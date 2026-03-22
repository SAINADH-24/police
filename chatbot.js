import { store } from '../data-store.js';
import { analyzeCDR } from '../modules/cdr-analysis.js';
import { analyzeTower } from '../modules/tower-analysis.js';
import { runCrossAnalysis } from '../modules/cross-analysis.js';

export function setupChatbot() {
    const chatInput = document.getElementById('chat-input-box');
    const sendBtn = document.getElementById('send-chat-btn');
    const msgContainer = document.getElementById('chatbot-messages');

    function addMessage(text, isUser = false) {
        const div = document.createElement('div');
        div.className = `msg ${isUser ? 'user-msg' : 'system-msg'}`;
        div.innerHTML = `<div class="msg-content">${text}</div>`;
        msgContainer.appendChild(div);
        msgContainer.scrollTop = msgContainer.scrollHeight;
    }

    function processQuery(query) {
        const q = query.toLowerCase();
        
        // Grab current context
        const data = store.data;
        
        if (q.includes("suspect") || q.includes("target")) {
            const cross = runCrossAnalysis(analyzeCDR(data.cdr, {}), analyzeTower(data.tower, {}), { suspiciousActivities: [] });
            if (cross.suspects.length > 0) {
                const top = cross.suspects[0];
                return `The highest priority suspect currently is <strong>${top.number}</strong> (Risk: ${top.level}). They appear in multiple datasets. Access the Cross Analysis panel for map and network graphs.`;
            }
            return "Currently, no high-priority suspects have been correlated. Please upload more datasets.";
        }
        
        if (q.includes("crime") || q.includes("location") || q.includes("tower")) {
            const tower = analyzeTower(data.tower, {});
            if (tower.newNumbers.length > 0) {
                return `We detected <strong>${tower.newNumbers.length} new anomalous numbers</strong> at the tower location on the incident date. First anomaly: ${tower.newNumbers[0].number}.`;
            }
            return "No anomalous numbers found at the tower locations based on current data.";
        }

        if (q.includes("late") || q.includes("night")) {
            const cdr = analyzeCDR(data.cdr, {});
            const lateCalls = cdr.suspiciousActivity.filter(s => s.reason.includes("Late-night"));
            if (lateCalls.length > 0) {
                return `Identified <strong>${lateCalls.length} numbers</strong> exhibiting late-night signaling behavior.`;
            }
            return "No suspicious late night calls found in the current datasets.";
        }

        return "I am unable to parse that request. Try asking: 'Find suspects', 'Who was at the crime location?', or 'Show late night calls'.";
    }

    function handleSend() {
        const text = chatInput.value.trim();
        if (!text) return;
        
        addMessage(text, true);
        chatInput.value = '';

        // Simulate thinking
        setTimeout(() => {
            const response = processQuery(text);
            addMessage(response, false);
        }, 600);
    }

    sendBtn.addEventListener('click', handleSend);
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSend();
    });
}

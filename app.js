import { store } from './data-store.js';
import { parseFile } from './parsers.js';
import { updateDashboardUI } from './ui/dashboard.js';
import { setupChatbot } from './ui/chatbot.js';
import { analyzeVoiceAudio } from './modules/voice-analysis.js';

// DOM Elements
const navItems = document.querySelectorAll('.nav-item');
const panels = document.querySelectorAll('.panel');
const fileInputs = {
    cdr: document.getElementById('upload-cdr'),
    tower: document.getElementById('upload-tower'),
    ipdr: document.getElementById('upload-ipdr')
};
const audioInput = document.getElementById('upload-audio');
const filterBtn = document.getElementById('apply-filters-btn');
const chatbotToggle = document.getElementById('toggle-chatbot');
const chatbotContainer = document.querySelector('.chatbot-container');

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initFileUploads();
    initAudioUpload();
    initFilters();
    initChatbot();
    initExport();
    
    // Subscribe UI to DataStore
    store.subscribe((data, filters) => {
        updateDashboardUI(data, filters);
    });
});

/**
 * Handle Sidebar Navigation
 */
function initNavigation() {
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            navItems.forEach(nav => nav.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));
            
            item.classList.add('active');
            const targetId = item.getAttribute('data-target');
            const targetPanel = document.getElementById(targetId);
            if (targetPanel) {
                targetPanel.classList.add('active');
            }
            
            // Re-render UI to fix chart sizing issues when switching display:none
            updateDashboardUI(store.data, store.filters);
        });
    });
}

/**
 * Handle File Uploads (CSV/XLSX)
 */
function initFileUploads() {
    Object.keys(fileInputs).forEach(type => {
        if (!fileInputs[type]) return;
        fileInputs[type].addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            
            try {
                const parsedData = await parseFile(file);
                store.setData(type, parsedData);
                // Notification handled by UI loop indirectly, but log it
                console.log(`Loaded ${type}`);
            } catch (err) {
                console.error(err);
                alert(`Error parsing file: ${err.message}`);
            }
        });
    });
}

/**
 * Handle Audio Upload
 */
function initAudioUpload() {
    if(!audioInput) return;
    const player = document.getElementById('audio-preview');
    const analyzeBtn = document.getElementById('analyze-audio-btn');
    const resultsList = document.getElementById('voice-results');
    let currentAudioFile = null;

    audioInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        currentAudioFile = file;

        const url = URL.createObjectURL(file);
        player.src = url;
        player.style.display = 'block';
        analyzeBtn.disabled = false;
        
        resultsList.innerHTML = `<li class="empty-state">Audio loaded. Ready for analysis.</li>`;
        
        // Auto-switch to voice panel
        const voiceNav = document.querySelector('[data-target="voice-panel"]');
        if (voiceNav) voiceNav.click();
    });

    if(analyzeBtn) {
        analyzeBtn.addEventListener('click', async () => {
            if (!currentAudioFile) return;
            analyzeBtn.disabled = true;
            analyzeBtn.innerHTML = 'Analyzing... <i class="ph ph-spinner ph-spin"></i>';
            
            const result = await analyzeVoiceAudio(currentAudioFile);
            
            resultsList.innerHTML = `
                <li><strong>Filename:</strong> <span>${result.filename}</span></li>
                <li><strong>Speaker Match:</strong> <span class="text-warning">${result.speakerMatch}</span></li>
                <li><strong>Emotion:</strong> <span>${result.emotion}</span></li>
                <li><strong>Risk Level:</strong> <span class="badge ${result.riskLevel === 'High' ? 'red' : 'orange'}">${result.riskLevel}</span></li>
                <li><strong>Duration:</strong> <span>${result.duration}</span></li>
            `;
            
            analyzeBtn.innerHTML = 'Analyze Voice Signature';
            analyzeBtn.disabled = false;
        });
    }
}

/**
 * Handle Sidebar Filters
 */
function initFilters() {
    if(!filterBtn) return;
    filterBtn.addEventListener('click', () => {
        const dateStart = document.getElementById('filter-date-start').value;
        const dateEnd = document.getElementById('filter-date-end').value;
        const targetNumber = document.getElementById('filter-number').value.trim();
        
        store.setFilters({ dateStart, dateEnd, targetNumber });
    });
}

/**
 * Toggle & Init Chatbot View
 */
function initChatbot() {
    if (chatbotToggle && chatbotContainer) {
        chatbotToggle.addEventListener('click', () => {
            chatbotContainer.classList.toggle('minimized');
            const icon = chatbotToggle.querySelector('i');
            if (chatbotContainer.classList.contains('minimized')) {
                icon.classList.replace('ph-caret-down', 'ph-caret-up');
            } else {
                icon.classList.replace('ph-caret-up', 'ph-caret-down');
            }
        });
        setupChatbot();
    }
}

/**
 * PDF Export Utility
 */
function initExport() {
    const exportBtn = document.getElementById('export-pdf-btn');
    if (!exportBtn) return;
    
    exportBtn.addEventListener('click', () => {
        // We export the currently active panel
        const activePanel = document.querySelector('.panel.active');
        if (!activePanel) return;
        
        const opt = {
            margin:       0.5,
            filename:     'forensics_report.pdf',
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, logging: false },
            jsPDF:        { unit: 'in', format: 'a3', orientation: 'landscape' }
        };

        // Add a temporary white background just for PDF readability since dark theme might not print well
        const oldBg = activePanel.style.backgroundColor;
        activePanel.style.backgroundColor = '#1F2937';
        activePanel.style.padding = '20px';

        exportBtn.innerHTML = '<i class="ph ph-spinner ph-spin"></i> Generating...';
        exportBtn.disabled = true;

        html2pdf().set(opt).from(activePanel).save().then(() => {
            activePanel.style.backgroundColor = oldBg;
            activePanel.style.padding = '';
            exportBtn.innerHTML = '<i class="ph ph-file-pdf"></i> Export Report';
            exportBtn.disabled = false;
        });
    });
}

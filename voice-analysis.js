/**
 * Voice Forensics Module (Mocked)
 */

export function analyzeVoiceAudio(file) {
    return new Promise((resolve) => {
        // Simulate a delay for audio processing
        setTimeout(() => {
            const mockEmotions = ['Aggressive / Shouting', 'Calm / Normal', 'Fear / Stress', 'Suspicious / Whispering'];
            const mockMatches = ['YES (Match found in db: Suspect #88)', 'NO'];
            const mockRiskLevels = ['High', 'Low', 'Medium', 'High'];

            // Pick randomly based on file size as a deterministic pseudo-random seed
            const sizeMod = file.size % 4;

            const result = {
                filename: file.name,
                speakerMatch: mockMatches[sizeMod % 2],
                emotion: mockEmotions[sizeMod],
                riskLevel: mockRiskLevels[sizeMod],
                duration: `${(Math.random() * 5 + 1).toFixed(2)} mins`
            };

            resolve(result);
        }, 1500); // 1.5s delay
    });
}

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    generateQuiz: (topic, apiKey, numQuestions, language, difficulty) => ipcRenderer.invoke('generate-quiz', topic, apiKey, numQuestions, language, difficulty)
});
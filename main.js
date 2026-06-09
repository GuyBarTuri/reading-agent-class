const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');

function createWindow () {
  const win = new BrowserWindow({
    width: 1100,
    height: 800,
    title: "Reading Agent Generator",
    webPreferences: {
      preload: path.join(__dirname, 'preload.js')
    }
  });
  win.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('generate-quiz', async (event, topic, apiKey, numQuestions, language, difficulty) => {
    if (!apiKey) throw new Error("API Key is missing");

    const ai = new GoogleGenAI({ apiKey: apiKey });
    
    // הגדרות קושי דינמיות
    let diffHeb = "";
    let diffEng = "";
    if (difficulty === "easy") {
        diffHeb = "רמת קושי קלה: כ-100 מילים, משפטים קצרים ואוצר מילים פשוט מאוד.";
        diffEng = "Easy level: around 100 words, short sentences, and very simple vocabulary.";
    } else if (difficulty === "medium") {
        diffHeb = "רמת קושי בינונית: כ-200 מילים, שפה תקנית ומשפטים מורכבים יותר.";
        diffEng = "Medium level: around 200 words, standard language and more complex sentences.";
    } else {
        diffHeb = "רמת קושי קשה: כ-500 מילים, שפה עשירה, מונחים מדעיים מאתגרים ופסקאות ארוכות.";
        diffEng = "Hard level: around 500 words, rich language, challenging scientific terms.";
    }

    const langInstruction = language === 'en' 
        ? `The story and questions MUST be in English. \n${diffEng} \nCRITICAL: Choose 3-5 difficult/scientific words in the story and wrap them EXACTLY like this: <span class='glossary-word' data-meaning='simple explanation for kids with 1 emoji'>word</span>. Use SINGLE QUOTES ('') for HTML attributes to not break the JSON.` 
        : `הסיפור והשאלות חייבים להיות בעברית מנוקדת. \n${diffHeb} \nקריטי: כדי לעזור לילדים, בחר 3-5 מילים קשות או מדעיות בסיפור, ועטוף אותן בדיוק כך: <span class='glossary-word' data-meaning='הסבר פשוט לילדים כולל אימוגי אחד'>המילה</span>. השתמש אך ורק בגרשיים בודדים (') בתוך תגית ה-HTML כדי לא לשבור את ה-JSON.`;

    const prompt = `אתה סוכן AI המשמש כסופר ילדים מומחה ויועץ פדגוגי ללימודי מדעים וטכנולוגיה לכיתה ג'.
הנושא שהוזמן: ${topic}

${langInstruction}

עליך לפרק את הסיפור למשפטים בודדים (כל משפט יהווה "שורה" במערך). אם ברצונך לרדת שורה (להתחיל פסקה חדשה), הוסף מחרוזת ריקה "" למערך.
בנוסף, ייצר בדיוק ${numQuestions} שאלות אמריקאיות. לכל שאלה 4 אפשרויות ותשובה אחת נכונה (אינדקס 0 עד 3). 

החזר את הפלט אך ורק במבנה ה-JSON הבא:
{
  "title": "שם הסיפור",
  "story_lines": [
    "משפט ראשון עם <span class='glossary-word' data-meaning='הסבר קצר 🌟'>מילה</span> בתוכו.",
    "משפט שני בסיפור.",
    ""
  ],
  "questions": [
    {
      "q": "השאלה?",
      "options": ["אפשרות 0", "אפשרות 1", "אפשרות 2", "אפשרות 3"],
      "answer": 1,
      "hintLineIndex": 0 
    }
  ]
}
הערה חשובה: "hintLineIndex" חייב להיות המספר המדויק של המשפט שבו מסתתרת התשובה. אל תוסיף שום טקסט מחוץ למבנה ה-JSON.`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: { responseMimeType: "application/json" }
        });
        
        let cleanJsonText = response.text.replace(/```json\n?/gi, '').replace(/```/g, '').trim();
        return JSON.parse(cleanJsonText);
        
    } catch (error) {
        console.error("API Error:", error);
        
        // הוספת בדיקה למכסה שנגמרה (429)
        if (error.status === 429 || (error.message && error.message.includes("429"))) {
            throw new Error("מכסת השימוש היומית הגיעה לסיומה. ניתן לנסות שוב מחר! 🛑");
        }
        
        throw error;
    }
});
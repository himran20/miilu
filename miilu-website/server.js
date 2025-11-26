const express = require('express');
const cors = require('cors');
const path = require('path');
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' })); // Allow large image uploads
app.use(express.static('public')); // Serve your HTML/CSS/Images

// Configuration - The Key lives here, safe from users
const API_KEY = process.env.GEMINI_API_KEY;
const TEXT_MODEL = 'gemini-2.5-flash-preview-09-2025';
const IMAGE_MODEL = 'gemini-2.5-flash-image-preview';

// --- VISUAL PROMPT ENHANCERS ---
// Moved from frontend to backend for security and cleanliness
const VISUAL_ENHANCERS = {
    essential: "Design Style: Clean, minimalist, and multi-purpose. Flooring: Use large, high-quality rectangular exercise mats (do not cover the whole floor). Lighting: Keep the lighting natural and bright, like a standard home living space. Mirrors: Add a single, stylish framed floor-length mirror. Atmosphere: Open and airy, fitting for a spare bedroom or living room corner.",
    pro: "Design Style: High-performance 'Garage Gym' aesthetic. Flooring: Install wall-to-wall interlocking black rubber gym tiles. Lighting: Use bright, cool-white LED track lighting or overhead panels for visibility. Mirrors: Cover one entire wall with frameless gym mirrors. Atmosphere: Serious, packed, and organized. A space dedicated 100% to training.",
    elite: "Design Style: Ultra-luxury 'Private Health Club' aesthetic. Flooring: Premium seamless rubber flooring with warm wood grain accents or a professional turf sled strip. Lighting: Dramatic mood lighting with hidden LED strips (amber or soft blue) and architectural fixtures. Mirrors: Wall-to-wall mirrors with integrated LED backlighting. Decor: Add acoustic wood slat paneling and indoor plants. Atmosphere: Expensive, spa-like, and boutique."
};

// Helper for Gemini API Calls
async function callGemini(model, payload) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Gemini API Error: ${response.status} - ${errorText}`);
    }
    return await response.json();
}

// --- API ROUTES ---

// 1. Generate Gym Design (Image)
app.post('/api/design', async (req, res) => {
    try {
        const { tier, goal, equipmentList, imageBase64, mimeType } = req.body;
        
        // Get the specific visual vibe for this tier
        const visualVibe = VISUAL_ENHANCERS[tier] || VISUAL_ENHANCERS['essential'];

        // Construct the Master Prompt
        const finalPrompt = `
            Transform this room into a professional home gym focused on ${goal}.
            ${visualVibe}
            Specific Equipment to Integrate: ${equipmentList}.
            Instructions:
            - Maintain the perspective and structural layout of the original room exactly.
            - Place equipment logically (e.g., heavy racks against walls, open space for movement).
            - Ensure the lighting and shadows match the new environment description.
            - Make it look photorealistic.
        `;
        
        const payload = {
            contents: [{
                parts: [
                    { text: finalPrompt },
                    { inlineData: { mimeType: mimeType, data: imageBase64 } }
                ]
            }],
            generationConfig: { responseModalities: ['IMAGE'] }
        };

        const data = await callGemini(IMAGE_MODEL, payload);
        res.json(data);
    } catch (error) {
        console.error('Design Error:', error);
        res.status(500).json({ error: 'Failed to generate design' });
    }
});

// 2. Generate Workout Plan (Text)
app.post('/api/workout', async (req, res) => {
    try {
        const { prompt, systemInstruction } = req.body;
        
        const payload = {
            contents: [{ parts: [{ text: prompt }] }],
            systemInstruction: { parts: [{ text: systemInstruction }] }
        };

        const data = await callGemini(TEXT_MODEL, payload);
        res.json(data);
    } catch (error) {
        console.error('Workout Error:', error);
        res.status(500).json({ error: 'Failed to generate workout' });
    }
});

// 3. AI Chat Coach (Text)
app.post('/api/chat', async (req, res) => {
    try {
        const { history, systemInstruction } = req.body;
        
        const payload = {
            contents: history,
            systemInstruction: { parts: [{ text: systemInstruction }] }
        };

        const data = await callGemini(TEXT_MODEL, payload);
        res.json(data);
    } catch (error) {
        console.error('Chat Error:', error);
        res.status(500).json({ error: 'Failed to chat' });
    }
});

// Serve the frontend for any other route
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
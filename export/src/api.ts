import express from 'express';
import cors from 'cors';
import { exportToPdf } from './pdf-generator';
import { validateUrlHost } from './url-validation';

const app = express();

const PORT = process.env.PORT;

// Le serveur d'export n'est appelé que par Django, de serveur à serveur : aucun
// navigateur n'a besoin d'en-têtes CORS. Des origines peuvent être autorisées
// via CORS_ALLOWED_ORIGINS (liste séparée par des virgules) ; vide par défaut.
const corsAllowedOrigins = (process.env.CORS_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: corsAllowedOrigins,
    credentials: true,
}));

app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
});

app.get('/api/export', async (req, res) => {
    const url = req.query.url as string;
    const headerUrl = req.query.headerUrl as string;
    const footerUrl = req.query.footerUrl as string;

    if (!url || !headerUrl || !footerUrl) {
        res.status(400).json({ error: 'Missing required parameters: url, headerUrl, footerUrl' });
        return;
    }

    let urls: { url: string; headerUrl: string; footerUrl: string };
    try {
        urls = {
            url: validateUrlHost(url),
            headerUrl: validateUrlHost(headerUrl),
            footerUrl: validateUrlHost(footerUrl),
        };
    } catch (error: any) {
        res.status(403).json({ error: 'Forbidden', message: error.message });
        return;
    }

    try {
        const pdfBuffer = await exportToPdf(urls);

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="export-${Date.now()}.pdf"`);
        res.send(pdfBuffer);
    } catch (error: any) {
        console.error('Export failed:', error);
        res.status(500).json({ error: 'PDF generation failed', message: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Export API running on port ${PORT}`);
    console.log(`GET /api/export?url=https://example.com/page&headerUrl=...&footerUrl=...`);
});

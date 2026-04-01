import jimp from 'jimp';
import fs from 'fs';
import path from 'path';

const sizes = [
    { name: 'favicon-16x16.png', size: 16 },
    { name: 'favicon-32x32.png', size: 32 },
    { name: 'favicon-48x48.png', size: 48 },
    { name: 'apple-touch-icon.png', size: 180 },
    { name: 'pwa-192x192.png', size: 192 },
    { name: 'pwa-512x512.png', size: 512 }
];

async function generateIcons() {
    const inputPath = path.join(process.cwd(), 'public', 'Icon.png');

    if (!fs.existsSync(inputPath)) {
        console.error("Input file not found:", inputPath);
        process.exit(1);
    }

    try {
        const image = await jimp.read(inputPath);

        for (const { name, size } of sizes) {
            const outputPath = path.join(process.cwd(), 'public', name);
            const clone = image.clone();
            clone.resize(size, size);
            await clone.writeAsync(outputPath);
            console.log(`Generated ${name} (${size}x${size})`);
        }

    } catch (err) {
        console.error("Error generating icons:", err);
    }
}

generateIcons();

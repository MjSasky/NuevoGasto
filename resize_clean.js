import jimp from 'jimp';
import fs from 'fs';
import path from 'path';

async function generateCleanIcons() {
    const inputPath = path.join(process.cwd(), 'public', 'Icon-removebg-preview.png');

    try {
        const image = await jimp.read(inputPath);

        const sizes = [
            { name: 'favicon-16x16.png', size: 16 },
            { name: 'favicon-32x32.png', size: 32 },
            { name: 'favicon-48x48.png', size: 48 }
        ];

        for (const { name, size } of sizes) {
            const outputPath = path.join(process.cwd(), 'public', name);
            const clone = image.clone();
            clone.resize(size, size); // it's already square
            await clone.writeAsync(outputPath);
            console.log(`Generated clean transparent ${name} (${size}x${size})`);
        }
    } catch (err) {
        console.error("Error generating icons:", err);
    }
}

generateCleanIcons();

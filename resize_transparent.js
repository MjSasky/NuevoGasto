import jimp from 'jimp';
import fs from 'fs';
import path from 'path';

async function generateTransparentIcons() {
    const inputPath = path.join(process.cwd(), 'public', 'Icon.png');

    try {
        const image = await jimp.read(inputPath);
        const width = image.bitmap.width;
        const height = image.bitmap.height;

        // Let's sample the background color from top-left corner
        const bgColor = jimp.intToRGBA(image.getPixelColor(10, 10)); // a little offset to avoid artifacts

        // distance function
        function colorDistance(c1, c2) {
            return Math.sqrt(
                Math.pow(c1.r - c2.r, 2) +
                Math.pow(c1.g - c2.g, 2) +
                Math.pow(c1.b - c2.b, 2)
            );
        }

        const MAX_DIST = 100; // Tuning tolerance threshold

        // We do a naive pixel isolation
        image.scan(0, 0, width, height, function (x, y, idx) {
            const r = this.bitmap.data[idx + 0];
            const g = this.bitmap.data[idx + 1];
            const b = this.bitmap.data[idx + 2];

            const dist = colorDistance({ r, g, b }, bgColor);

            if (dist < MAX_DIST) {
                // map alpha quadratically based on distance from background
                // dist 0 = fully transparent, dist MAX_DIST = full alpha
                const ratio = dist / MAX_DIST;
                const newAlpha = Math.floor(Math.pow(ratio, 2) * 255);
                this.bitmap.data[idx + 3] = Math.min(newAlpha, this.bitmap.data[idx + 3]);
            }
        });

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
            console.log(`Generated transparent ${name} (${size}x${size})`);
        }
    } catch (err) {
        console.error("Error generating transparent icons:", err);
    }
}

generateTransparentIcons();

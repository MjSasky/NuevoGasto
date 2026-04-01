from PIL import Image
import os

def create_square_icons(input_path, output_dir):
    try:
        # Load the image
        img = Image.open(input_path)
        
        # Convert to RGBA if not already to handle any transparency (though we want to eliminate it)
        if img.mode != 'RGBA':
            img = img.convert('RGBA')

        # Since the image has black/transparent rounded corners in the source file provided, 
        # we need to crop slightly into the center to get a PERFECT square with no corner artifacts for iOS.
        width, height = img.size
        # The user requested to zoom in incredibly heavily on the icon so the '$' sign 
        # occupies the entire bounding box, even when scaled down to a small browser tab favicon.
        # Let's crop an extreme 28% from all sides to effectively "zoom in" heavily on the center.
        crop_amount_x = int(width * 0.28)
        crop_amount_y = int(height * 0.28)
        
        # Crop the image (left, upper, right, lower)
        cropped_img = img.crop((
            crop_amount_x, 
            crop_amount_y, 
            width - crop_amount_x, 
            height - crop_amount_y
        ))
        
        # iOS requires EXACTLY solid background without alpha channels for the apple-touch-icon.
        # So we convert the cropped image to RGB to strip the alpha channel entirely.
        final_img = Image.new("RGB", cropped_img.size, (255, 255, 255))
        final_img.paste(cropped_img, mask=cropped_img.split()[3] if len(cropped_img.split()) == 4 else None)

        # Generate 192x192
        img_192 = final_img.resize((192, 192), Image.Resampling.LANCZOS)
        path_192 = os.path.join(output_dir, 'pwa-192x192.png')
        img_192.save(path_192, 'PNG')
        print(f"Successfully generated {path_192}")

        # Generate 512x512
        img_512 = final_img.resize((512, 512), Image.Resampling.LANCZOS)
        path_512 = os.path.join(output_dir, 'pwa-512x512.png')
        img_512.save(path_512, 'PNG')
        print(f"Successfully generated {path_512}")
        
    except Exception as e:
        print(f"Error processing image: {e}")

if __name__ == "__main__":
    # Input is the image provided by the user (assuming it's in the current directory or provide path)
    # The user provided an image in the chat, I need to know where it is saved or use a default approach.
    # Since I'm an AI, I can't read the image direct from chat drop, I'll need to use the one in public if it's there
    # Wait, the user attached an image, I need to process that specific image.
    # Let's specify the input path as a CLI argument for flexibility.
    import sys
    if len(sys.argv) > 2:
        create_square_icons(sys.argv[1], sys.argv[2])
    else:
        print("Usage: python resize_icons.py <input_image_path> <output_directory>")

package io.github.samska.sandbox.catalog.application;

import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Set;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.MemoryCacheImageOutputStream;

import org.springframework.stereotype.Component;

/**
 * Smaller copies of a stored image for {@code srcset} (SS-140). Only a fixed set of widths is served, so the
 * request cannot ask for an arbitrary amount of work. The stored image has already been decoded and
 * re-encoded by {@link ProductMediaNormalizer}, so only a trusted JPEG reaches this class.
 */
@Component
public class MediaResizer {

    public static final Set<Integer> WIDTHS = Set.of(320, 640);
    private static final float QUALITY = 0.82f;

    /** The image scaled to {@code width} pixels wide, or the original bytes when it is not wider than that. */
    public byte[] resize(byte[] jpeg, int width) {
        if (!WIDTHS.contains(width)) {
            throw new InvalidMediaException();
        }
        try {
            var source = ImageIO.read(new ByteArrayInputStream(jpeg));
            if (source == null) {
                throw new InvalidMediaException();
            }
            if (source.getWidth() <= width) {
                return jpeg;
            }
            int height = Math.max(1, Math.round((float) source.getHeight() * width / source.getWidth()));
            var scaled = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
            Graphics2D graphics = scaled.createGraphics();
            try {
                graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                graphics.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
                graphics.drawImage(source, 0, 0, width, height, null);
            } finally {
                graphics.dispose();
            }
            return encode(scaled);
        } catch (IOException exception) {
            throw new InvalidMediaException();
        }
    }

    private static byte[] encode(BufferedImage image) throws IOException {
        var bytes = new ByteArrayOutputStream();
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpeg").next();
        try (var output = new MemoryCacheImageOutputStream(bytes)) {
            var parameters = writer.getDefaultWriteParam();
            parameters.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            parameters.setCompressionQuality(QUALITY);
            writer.setOutput(output);
            writer.write(null, new IIOImage(image, null, null), parameters);
        } finally {
            writer.dispose();
        }
        return bytes.toByteArray();
    }
}

package studio.photo;

import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.*;
import java.util.zip.*;

/** Builds only our own fixed, offline album application. No input APK or code is accepted from the user. */
public final class PackWriter {
    public static final int LIMIT = 128;
    public static final String ALBUM = "app.iconforge.album";
    private static final int VERSION_MARKER = 0x36412e5a;
    public interface Images { byte[] png(int index) throws IOException; }

    private static byte[] read(InputStream stream) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = stream.read(buf)) != -1) bytes.write(buf,0,n);
        return bytes.toByteArray();
    }

    private static void put(ZipOutputStream out, String path, byte[] data) throws IOException {
        ZipEntry entry = new ZipEntry(path);
        if (path.equals("resources.arsc") || path.endsWith(".png")) {
            CRC32 crc = new CRC32();
            crc.update(data);
            entry.setMethod(ZipEntry.STORED);
            entry.setSize(data.length);
            entry.setCompressedSize(data.length);
            entry.setCrc(crc.getValue());
        }
        out.putNextEntry(entry);
        out.write(data);
        out.closeEntry();
    }

    private static void version(byte[] manifest, int code) throws IOException {
        // The build script reserves exactly one TYPE_INT_DEC attribute for the album version.
        ByteBuffer b = ByteBuffer.wrap(manifest).order(ByteOrder.LITTLE_ENDIAN);
        int matches = 0;
        for (int i=4; i+4<=manifest.length; i+=4) {
            if (b.getInt(i-4)==0x10000008 && b.getInt(i)==VERSION_MARKER) {
                b.putInt(i, code);
                matches++;
            }
        }
        if (matches!=1 || code<=0) throw new IOException("图标包版本模板不正确");
    }

    /** Both the compiled and plain appfilter are derived from the same component list. */
    public static void build(InputStream template, InputStream dex, File scratch, File result,
            int code, List<String> targets, List<String> labels, Images images,
            PrivateKey key, X509Certificate cert) throws Exception {
        build(template, dex, null, scratch, result, code, targets, labels, images, key, cert);
    }

    public static void build(InputStream template, InputStream dex, InputStream logo, File scratch, File result,
            int code, List<String> targets, List<String> labels, Images images,
            PrivateKey key, X509Certificate cert) throws Exception {
        int count = targets.size();
        if (count==0 || count>LIMIT || labels.size()!=count) throw new IOException("图标数量不正确");
        byte[] logoBytes = logo==null ? null : read(logo);
        List<String> components = new ArrayList<>();
        StringBuilder plain = new StringBuilder("<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<resources>\n");
        for (int i=0; i<count; i++) {
            String target = targets.get(i);
            // Unassigned photos belong to the manual picker and never override an installed app.
            if (target.isEmpty()) target = ALBUM + "/" + ALBUM + ".Photo" + i;
            if (target.length()>900 || !target.matches("[\\p{L}\\p{N}_.$]+/[\\p{L}\\p{N}_.$-]+"))
                throw new IOException("应用入口无效，请重新关联或取消关联");
            String component = "ComponentInfo{" + target + "}";
            components.add(component);
            plain.append("  <item component=\"").append(component).append("\" drawable=\"icon_")
                .append(i).append("\"/>\n");
        }
        plain.append("</resources>\n");
        try {
            try (ZipInputStream zip = new ZipInputStream(new BufferedInputStream(template));
                 ZipOutputStream out = new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(scratch)))) {
                ZipEntry entry;
                int written = 0;
                boolean logoWritten = false;
                while ((entry = zip.getNextEntry())!=null) {
                    String name = entry.getName();
                    byte[] data = read(zip);
                    if (name.equals("AndroidManifest.xml")) version(data, code);
                    else if (name.equals("res/xml/appfilter.xml")) data = FilterXml.encode(components);
                    else if (name.equals("assets/appfilter.xml")) data = plain.toString().getBytes(StandardCharsets.UTF_8);
                    else if (logoBytes!=null && name.startsWith("res/drawable-nodpi") && name.endsWith("/pack_logo.png")) {
                        data = logoBytes;
                        logoWritten = true;
                    }
                    else if (name.startsWith("res/drawable-nodpi") && name.contains("/icon_") && name.endsWith(".png")) {
                        int index = Integer.parseInt(name.substring(name.indexOf("/icon_")+6,name.length()-4));
                        data = images.png(index);
                        written++;
                    }
                    put(out, name, data);
                }
                if (written!=count) throw new IOException("模板与图标数量不一致");
                if (logoBytes!=null && !logoWritten) throw new IOException("模板缺少应用图标");
                put(out,"assets/labels.txt",String.join("\n",labels).getBytes(StandardCharsets.UTF_8));
                put(out,"classes.dex",read(dex));
            }
            ApkSigner.SignerConfig config = new ApkSigner.SignerConfig.Builder("album",key,
                    Collections.singletonList(cert)).build();
            new ApkSigner.Builder(Collections.singletonList(config))
                .setInputApk(scratch).setOutputApk(result).setMinSdkVersion(26)
                .setAlignmentPreserved(false).setV1SigningEnabled(true).setV2SigningEnabled(true)
                .setV3SigningEnabled(true).setV4SigningEnabled(false).build().sign();
            ApkVerifier.Result verified = new ApkVerifier.Builder(result)
                .setMinCheckedPlatformVersion(26).setMaxCheckedPlatformVersion(36).build().verify();
            if (!verified.isVerified()) throw new IOException("生成图标包的签名校验失败");
        } finally {
            scratch.delete();
        }
    }
}

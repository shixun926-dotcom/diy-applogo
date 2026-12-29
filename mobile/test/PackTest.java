package studio.photo;

import java.io.*;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.awt.image.BufferedImage;
import javax.imageio.ImageIO;
import java.util.*;
import java.util.zip.ZipFile;

public class PackTest {
    public static void main(String[] args) throws Exception {
        KeyStore store = KeyStore.getInstance("PKCS12");
        char[] password = System.getenv("PACK_STORE_PASS").toCharArray();
        try (InputStream in = new FileInputStream(args[1])) { store.load(in,password); }
        for (int count : new int[]{1,3,12,PackWriter.LIMIT}) {
            List<String> targets = new ArrayList<>(), labels = new ArrayList<>();
            for (int i=0; i<count; i++) {
                labels.add("照片 " + i);
                targets.add(i==0 ? "com.tencent.mm/com.tencent.mm.ui.LauncherUI" : "");
            }
            File output = new File("album"+count+".apk");
            try (InputStream template = new FileInputStream(new File(args[0],count+".bin"));
                 InputStream dex = new FileInputStream(new File(args[0],"viewer.bin"));
                 InputStream logo = new FileInputStream(new File(args[0],"logo.bin"))) {
                PackWriter.build(template,dex,logo,new File("temp.apk"), output,count+1,targets,labels,i -> {
                    BufferedImage image = new BufferedImage(192,192, BufferedImage.TYPE_INT_ARGB);
                    image.setRGB(0,0,0xff00ab00+i);
                    image.setRGB(191,191,0xff112200+i);
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    ImageIO.write(image,"png",out);
                    return out.toByteArray();
                }, (PrivateKey)store.getKey("iconpack",password), (X509Certificate)store.getCertificate("iconpack"));
            }
            try (ZipFile apk = new ZipFile(output)) {
                if (apk.getEntry("classes.dex")==null) throw new AssertionError();
                BufferedImage packLogo = ImageIO.read(apk.getInputStream(apk.stream()
                    .filter(e -> e.getName().endsWith("/pack_logo.png")).findFirst().get()));
                if (packLogo.getWidth()!=432 || packLogo.getHeight()!=432) throw new AssertionError();
                for (int i=0; i<count; i++) {
                    String tail = "/" + PackWriter.iconName(i) + ".png";
                    BufferedImage image = ImageIO.read(apk.getInputStream(apk.stream()
                        .filter(e -> e.getName().endsWith(tail)).findFirst().get()));
                    if (image.getRGB(0,0)!=0xff00ab00+i || image.getRGB(191,191)!=0xff112200+i
                        || image.getWidth()!=192 || image.getHeight()!=192) throw new AssertionError();
                }
            }
        }
    }
}

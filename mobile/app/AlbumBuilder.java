package studio.photo;

import android.content.Context;
import android.content.pm.PackageManager;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import java.io.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;
import javax.security.auth.x500.X500Principal;

final class AlbumBuilder {
    private static final String ALIAS="photo-album-v1";

    static File build(Context context,List<Photo> photos) throws Exception {
        KeyStore store=KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (!store.containsAlias(ALIAS)) {
            KeyPairGenerator generator=KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_RSA,"AndroidKeyStore");
            generator.initialize(new KeyGenParameterSpec.Builder(ALIAS,
                KeyProperties.PURPOSE_SIGN|KeyProperties.PURPOSE_VERIFY)
                .setCertificateSubject(new X500Principal("CN=Wenhe Album"))
                .setCertificateNotAfter(new Date(System.currentTimeMillis()+1000L*86400*10950))
                .setKeySize(2048)
                .setDigests(KeyProperties.DIGEST_SHA256,KeyProperties.DIGEST_SHA512)
                .setSignaturePaddings(KeyProperties.SIGNATURE_PADDING_RSA_PKCS1)
                .build());
            generator.generateKeyPair();
        }
        X509Certificate cert=(X509Certificate)store.getCertificate(ALIAS);
        PrivateKey key=(PrivateKey)store.getKey(ALIAS,null);
        int version=context.getSharedPreferences("album",0).getInt("lastVersion",0)+1;
        PackageManager pm=context.getPackageManager();
        try {
            long installed=pm.getPackageInfo(PackWriter.ALBUM,0).getLongVersionCode();
            if (!pm.hasSigningCertificate(PackWriter.ALBUM,cert.getEncoded(),PackageManager.CERT_INPUT_RAW_X509))
                throw new IOException("已安装的「文和相册」使用了其他签名。请确认旧包内的图标已备份，再自行卸载旧的文和相册安装包。");
            version=Math.max(version,(int)installed+1);
        } catch (PackageManager.NameNotFoundException absent) { /* first installation */ }
        ArrayList<String> targets=new ArrayList<>(), labels=new ArrayList<>();
        for (Photo p:photos) {
            targets.add(p.target);
            labels.add(p.name(labels.size()).replace('\n',' ').replace('\r',' '));
        }
        File unsigned=new File(context.getCacheDir(),"draft.tmp");
        File output=OutputProvider.create(context,"apk");
        try (InputStream src=context.getAssets().open(photos.size()+".bin");
             InputStream dex=context.getAssets().open("viewer.bin");
             InputStream logo=context.getAssets().open("logo.bin")) {
            PackWriter.build(src,dex,logo,unsigned,output,version,targets,labels,i -> photos.get(i).png(context),key,cert);
        } catch (Throwable error) {
            output.delete();
            throw error;
        }
        context.getSharedPreferences("album",0).edit().putInt("lastVersion",version).apply();
        return output;
    }
}

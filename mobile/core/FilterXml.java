package studio.photo;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/** Android ResXMLTree for the small, namespace-free <resources><item .../></resources> format.
 * Only component and image strings are dynamic. All other resources are compiled by AAPT2.
 */
final class FilterXml {
    private static void node(ByteBuffer b, int type, int size, int line, int name) {
        b.putShort((short) type).putShort((short)16).putInt(size);
        b.putInt(line).putInt(-1).putInt(-1).putInt(name);
    }

    private static void start(ByteBuffer b, int line, int name, int attributes) {
        node(b,0x102,36+attributes*20,line,name);
        b.putShort((short)20).putShort((short)20).putShort((short)attributes);
        b.putShort((short)0).putInt(0);
    }

    private static void attr(ByteBuffer b, int name, int value) {
        b.putInt(-1).putInt(name).putInt(value);
        b.putShort((short)8).put((byte)0).put((byte)3).putInt(value);
    }

    static byte[] encode(List<String> targets) {
        List<String> pool = new ArrayList<>(Arrays.asList("resources","item","component","drawable"));
        for (int i=0; i<targets.size(); i++) {
            pool.add(targets.get(i));
            pool.add(PackWriter.iconName(i));
        }
        ByteBuffer b = ByteBuffer.allocate(1024 + targets.size()*2200).order(ByteOrder.LITTLE_ENDIAN);
        b.putInt(0x00080003).putInt(0);
        int block = b.position(), data = block+28+pool.size()*4;
        b.putInt(0x001c0001).putInt(0).putInt(pool.size()).putInt(0).putInt(0).putInt(data-block).putInt(0);
        b.position(data);
        for (int i=0; i<pool.size(); i++) {
            String s = pool.get(i);
            b.putInt(block+28+i*4, b.position()-data);
            b.putShort((short)s.length());
            for (int c=0; c<s.length(); c++) b.putChar(s.charAt(c));
            b.putShort((short)0);
        }
        while (b.position()%4!=0) b.put((byte)0);
        b.putInt(block+4,b.position()-block);
        b.putInt(0x00080180).putInt(8);
        start(b,2,0,0);
        for (int i=0; i<targets.size(); i++) {
            int line = 3 + i;
            start(b,line,1,2);
            attr(b,2,4+i*2);
            attr(b,3,5+i*2);
            node(b,0x103,24,line,1);
        }
        node(b,0x103,24,3+targets.size(),0);
        b.putInt(4,b.position());
        return Arrays.copyOf(b.array(), b.position());
    }
}

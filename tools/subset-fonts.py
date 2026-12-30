# Usage: python tools/subset-fonts.py <google/fonts ofl folder> <output folder> <font id>
# Requires fonttools and brotli. Sources and license checks are listed in docs/FONTS.md.
import sys,os,time
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer
F,O,job=sys.argv[1:4]
def codec(name,rows,cells=range(0xA1,0xFF)):
    s=set()
    for a in rows:
        for b in cells:
            try:s.add(ord(bytes([a,b]).decode(name)))
            except (UnicodeDecodeError,TypeError):pass
    return s
R=lambda a,b:set(range(a,b+1))
latin=R(0x20,0x7e)|R(0xa0,0x17f)|R(0x1cd,0x1dc)|R(0x250,0x2af)|R(0x2b0,0x2ff)|R(0x300,0x36f)|R(0x2010,0x205e)|R(0x20a0,0x20bf)|R(0x2190,0x2193)|{0x2122,0x2212,0x1e3f,0x1e7d}
cjkp=R(0x3000,0x303f)|R(0xff00,0xffef)
ks=codec('euc_kr',range(0xa1,0xaf))|codec('euc_kr',range(0xb0,0xc9))
hangul=R(0xac00,0xd7a3)|R(0x3131,0x318e)
jis=codec('euc_jp',range(0xa1,0xf5))|R(0x3040,0x30ff)|R(0x31f0,0x31ff)|{ord(c) for c in '𠮟剝塡頰'}
gb=codec('gb2312',range(0xa1,0xf8))
big=codec('big5',range(0xa4,0xc7),list(range(0x40,0x7f))+list(range(0xa1,0xff)))
J={
 'gowun-dodum':('gowundodum/GowunDodum-Regular.ttf',latin|cjkp|ks|hangul,None),
 'gowun-batang-400':('gowunbatang/GowunBatang-Regular.ttf',latin|cjkp|ks|hangul,None),
 'gowun-batang-700':('gowunbatang/GowunBatang-Bold.ttf',latin|cjkp|ks|hangul,None),
 'literata':('literata/Literata[opsz,wght].ttf',latin,{'opsz':14,'wght':(400,700)}),
 'noto-sans':('notosans/NotoSans[wdth,wght].ttf',latin,{'wdth':100,'wght':(400,700)}),
 'noto-serif-jp':('notoserifjp/NotoSerifJP[wght].ttf',latin|cjkp|jis,{'wght':(400,700)}),
 'noto-serif-sc':('notoserifsc/NotoSerifSC[wght].ttf',latin|cjkp|gb|big,{'wght':(400,700)}),
}
src,chars,axes=J[job]
t=time.time()
o=subset.Options();o.hinting=False;o.name_IDs=['*'];o.name_legacy=True;o.notdef_outline=True
o.layout_features=['kern','liga','calt','locl','ccmp','mark','mkmk','rlig','clig'];o.flavor='woff2'
f=TTFont(f'{F}/{src}');have=set(f.getBestCmap())
s=subset.Subsetter(o);s.populate(unicodes=chars);s.subset(f)
if axes:f=instancer.instantiateVariableFont(f,axes)
f.flavor='woff2';f.save(f'{O}/{job}.woff2')
print(f'{job:18} {os.path.getsize(f"{O}/{job}.woff2")/1e6:6.2f} MB chars {len(f.getBestCmap())} {time.time()-t:.0f}s',flush=True)

"""Local, non-generative preparation of owner-provided product/brand assets.

pip install Pillow numpy opencv-python-headless
python scripts/prepare_assets.py --heif-convert /path/to/heif-convert --pdftoppm /path/to/pdftoppm
Original files are never modified. Review the generated contact sheets before use.
"""
from pathlib import Path
import argparse
import hashlib
import json
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.cache/python-assets'))
import cv2  # noqa: E402
import numpy as np  # noqa: E402
from PIL import Image, ImageDraw, ImageFilter  # noqa: E402

PRODUCTS = [
    ('5896', 'mexicano'), ('5900', 'barbecue'), ('5901', 'hot-chili'),
    ('5904', 'hot-ketchup'), ('5908', 'ketchup'), ('5911', 'amba'),
    ('5917', 'mustard'), ('5919', 'thousand-island'),
    ('5923', 'sweet-chili'), ('5927', 'mayonnaise'),
]


def bottle_alpha(rgb, slug):
    """Find exterior silhouette; fill label holes instead of deleting green print."""
    h, w = rgb.shape[:2]
    r, g, b = [rgb[:, :, c].astype(float) for c in range(3)]
    green = (g > r * 1.08) & (g > b * 1.03)
    candidate = (~green).astype('uint8') * 255
    candidate[:, :int(w*.23)] = 0
    candidate[:, int(w*.76):] = 0
    candidate[:int(h*.025)] = 0
    candidate[int(h*.93):] = 0
    candidate = cv2.morphologyEx(candidate, cv2.MORPH_CLOSE,np.ones((7,7),np.uint8))
    contours, _ = cv2.findContours(candidate,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    outline = np.zeros((h,w),np.uint8)
    cv2.drawContours(outline,[max(contours,key=cv2.contourArea)],-1,255,cv2.FILLED)
    cap = np.zeros_like(outline)
    if slug == 'hot-ketchup':
        # Trace the actual green cap. Chroma key alone would destroy this product detail.
        points = [(270,75),(275,65),(296,57),(326,52),(361,50),(394,52),
                  (422,57),(438,65),(443,76),(446,136),(442,144),(425,149),
                  (401,152),(308,153),(283,150),(271,143),(269,127)]
        points = np.array([(round(x*w/750),round(y*h/1000)) for x,y in points],np.int32)
        cv2.fillPoly(cap,[points],255)
        outline = cv2.bitwise_or(outline, cap)
    # Protect the full convex bottle body, not individual non-green label fragments.
    # Separate cap/neck bands retain their narrow silhouettes without cap-to-body wings.
    protected = np.zeros_like(outline)
    for lower, upper in [(0, .155), (.155, .20), (.20, 1.0)]:
        band = outline.copy()
        band[:round(h*lower)] = 0
        band[round(h*upper):] = 0
        ys, xs = np.where(band > 0)
        if len(xs):
            hull = cv2.convexHull(np.column_stack((xs, ys)).astype(np.int32))
            cv2.fillConvexPoly(protected,hull,255)
    outline=protected
    # GrabCut only refines a narrow uncertain boundary. Interior labels remain protected.
    inner = cv2.erode(outline,np.ones((15,15),np.uint8))
    outer = cv2.dilate(outline,np.ones((9,9),np.uint8))
    mask = np.full((h,w),cv2.GC_BGD,np.uint8)
    mask[outer > 0] = cv2.GC_PR_BGD
    mask[outline > 0] = cv2.GC_PR_FGD
    mask[inner > 0] = cv2.GC_FGD
    cv2.grabCut(rgb,mask,None,np.zeros((1,65),np.float64),np.zeros((1,65),np.float64),2,cv2.GC_INIT_WITH_MASK)
    alpha=np.where((mask==cv2.GC_FGD)|(mask==cv2.GC_PR_FGD),255,0).astype(np.uint8)
    if slug == 'hot-ketchup': alpha = cv2.bitwise_or(alpha, cap)
    # Filling every horizontal interior span prevents color-key holes reaching in
    # through printed green peppers/herbs at the edge of the original label.
    for y in range(h):
        xs=np.flatnonzero(alpha[y])
        if len(xs): alpha[y,xs[0]:xs[-1]+1]=255
    contours,_=cv2.findContours(alpha,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
    alpha[:]=0
    cv2.drawContours(alpha,[max(contours,key=cv2.contourArea)],-1,255,cv2.FILLED)
    # Subpixel antialiasing, with no replacement/repainting of the original label.
    alpha=np.array(Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(.45)))
    return alpha


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--heif-convert',default=shutil.which('heif-convert'))
    parser.add_argument('--pdftoppm',default=shutil.which('pdftoppm'))
    args=parser.parse_args()
    cache=ROOT/'.cache/assets'; raw=cache/'raw';raw.mkdir(parents=True,exist_ok=True)
    target=ROOT/'client/public/assets/sauces';target.mkdir(parents=True,exist_ok=True)
    report=[]
    for number,slug in PRODUCTS:
        source=ROOT/'assets-source/sauces'/f'IMG_{number}.HEIC'
        if not source.exists():
            source=ROOT/'assets-source/sauces/sanitized'/f'IMG_{number}.HEIC'
        decoded=raw/f'IMG_{number}.png'
        if not decoded.exists():
            if not args.heif_convert: raise SystemExit('Provide --heif-convert for HEIC decoding')
            subprocess.run([args.heif_convert,str(source),str(decoded)],check=True)
        im=Image.open(decoded).convert('RGB')
        im.thumbnail((1500,2000),Image.Resampling.LANCZOS)
        rgb=np.array(im);alpha=bottle_alpha(rgb,slug)
        rgba=np.dstack((rgb,alpha))
        ys,xs=np.where(alpha>16)
        bottle=Image.fromarray(rgba).crop((xs.min()-2,ys.min()-2,xs.max()+3,ys.max()+3))
        bottle.thumbnail((740,1320),Image.Resampling.LANCZOS)
        canvas=Image.new('RGBA',(800,1400),(0,0,0,0))
        canvas.alpha_composite(bottle,((800-bottle.width)//2,1360-bottle.height))
        destination=target/f'{slug}.webp'
        canvas.save(destination,'WEBP',quality=94,method=6,exact=True)
        small=canvas.resize((320,560),Image.Resampling.LANCZOS)
        small.save(target/f'{slug}-320.webp','WEBP',quality=90,method=6,exact=True)
        report.append({'source':source.relative_to(ROOT).as_posix(),'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),
                       'asset':destination.relative_to(ROOT).as_posix(),'canvas':[800,1400],
                       'bytes':destination.stat().st_size,'netWeightGrams':380})
        print(slug,destination.stat().st_size,flush=True)
    for background in ['kitchen','istanbul']:
        im=Image.open(ROOT/f'assets-source/backgrounds/{background}.jpg').convert('RGB')
        im.thumbnail((2000,1400),Image.Resampling.LANCZOS)
        if background=='kitchen':im=im.filter(ImageFilter.GaussianBlur(5))
        im.save(ROOT/f'client/public/assets/backgrounds/{background}.webp','WEBP',quality=84,method=6)
    logo_raster=cache/'logo-page.png'
    if not logo_raster.exists():
        if not args.pdftoppm:raise SystemExit('Provide --pdftoppm to render the original logo PDF')
        subprocess.run([args.pdftoppm,'-png','-singlefile','-scale-to','1600',str(ROOT/'assets-source/brand/10.pdf'),str(cache/'logo-page')],check=True)
    logo=np.array(Image.open(logo_raster).convert('RGB'))
    # Only white connected to the page boundary becomes transparent. White lettering,
    # red arch and the entire chef-hat region retain their original pixels.
    near_white=(logo.min(axis=2)>245).astype(np.uint8)
    _,labels=cv2.connectedComponents(near_white)
    background=labels==labels[0,0]
    alpha=np.where(background,0,255).astype(np.uint8)
    # Protect the hat's white interior, which shares the page's central white field.
    h,w=alpha.shape
    hat=np.zeros_like(alpha)
    points=np.array([(630,630),(648,585),(681,580),(687,545),(708,518),(738,504),
                     (771,511),(793,503),(821,505),(848,521),(862,522),(892,538),
                     (922,576),(945,601),(972,628),(969,658),(942,672),(918,674),
                     (924,721),(887,717),(846,713),(800,717),(755,723),(706,732),
                     (699,690),(668,687),(642,667)],np.int32)
    points[:,0]=(points[:,0]*w/1600).astype(int);points[:,1]=(points[:,1]*h/896).astype(int)
    cv2.fillPoly(hat,[points],255)
    alpha=cv2.bitwise_or(alpha,hat)
    ys,xs=np.where(alpha>0)
    logo_out=Image.fromarray(np.dstack((logo,alpha))).crop((xs.min()-3,ys.min()-3,xs.max()+4,ys.max()+4))
    logo_out.thumbnail((1000,600),Image.Resampling.LANCZOS)
    logo_out.save(ROOT/'client/public/assets/logos/progress-logo.png',optimize=True)
    (ROOT/'docs/ASSET_MANIFEST.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
    for color,label in [('#111a14','dark'),('#eeeeea','light')]:
        sheet=Image.new('RGB',(1600,1100),color);draw=ImageDraw.Draw(sheet)
        for i,(_,slug) in enumerate(PRODUCTS):
            bottle=Image.open(target/f'{slug}.webp');bottle.thumbnail((275,480))
            x=(i%5)*320+(320-bottle.width)//2;y=(i//5)*550
            sheet.paste(bottle,(x,y),bottle)
            draw.text(((i%5)*320+25,y+500),slug,fill='#b69b62' if label=='dark' else '#333333')
        sheet.save(cache/f'cutouts-{label}.jpg',quality=94)


if __name__=='__main__':main()

// Conservative text-geometry detection; never splits scans without a text layer.
// Rectangles stay normalized in the original PDF coordinate plane.
export function detectReadingColumns(lines, bounds) {
    if (!bounds || !Array.isArray(lines)) return null;
    const body = lines.filter(l => !l.vertical && !l.sideCandidate && l.text?.trim().length >= 10
        && l.rect[2] - l.rect[0] > .12 && l.rect[3] - l.rect[1] < .06
        && l.rect[0] >= bounds[0] - .01 && l.rect[2] <= bounds[2] + .01
        && l.rect[1] >= bounds[1] - .01 && l.rect[3] <= bounds[3] + .01);
    if (body.length < 14 || body.length > 1200) return null;
    let best;
    for (let split = .32; split <= .68; split += .01) {
        const left = body.filter(l => l.rect[2] < split - .005);
        const right = body.filter(l => l.rect[0] > split + .005);
        if (left.length < 6 || right.length < 6 || left.length + right.length < body.length * .84) continue;
        const a = [Math.min(...left.map(l=>l.rect[0])),Math.min(...left.map(l=>l.rect[1])),Math.max(...left.map(l=>l.rect[2])),Math.max(...left.map(l=>l.rect[3]))];
        const b = [Math.min(...right.map(l=>l.rect[0])),Math.min(...right.map(l=>l.rect[1])),Math.max(...right.map(l=>l.rect[2])),Math.max(...right.map(l=>l.rect[3]))];
        const gap = b[0]-a[2], overlap = Math.min(a[3],b[3])-Math.max(a[1],b[1]);
        const widths = [a[2]-a[0], b[2]-b[0]];
        if (gap < .018 || gap > .16 || Math.min(...widths) < .2 || Math.max(...widths)/Math.min(...widths)>1.6
            || overlap < .28 || overlap < Math.max(a[3]-a[1],b[3]-b[1])*.55) continue;
        const aligned = left.filter(l => right.some(r => Math.abs(l.rect[1]+l.rect[3]-r.rect[1]-r.rect[3])/2
            < Math.max(l.rect[3]-l.rect[1],r.rect[3]-r.rect[1])*.8)).length;
        if (aligned < Math.min(left.length,right.length)*.5) continue;
        // Full-width body prose is evidence against a real two-column page.
        const crossing = body.filter(l => l.rect[0]<split && l.rect[2]>split);
        if (crossing.some(l => (l.rect[1]+l.rect[3])/2 > Math.max(a[1],b[1])+.04
                && (l.rect[1]+l.rect[3])/2 < Math.min(a[3],b[3])-.04)) continue;
        const score = Math.min(left.length,right.length)*overlap;
        if (!best || score>best.score) best = {score,columns:[[bounds[0],bounds[1],a[2],bounds[3]],[b[0],bounds[1],bounds[2],bounds[3]]]};
    }
    return best?.columns || null;
}

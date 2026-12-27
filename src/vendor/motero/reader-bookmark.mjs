// The Bookmark tag is the canonical marker. Older notes using a localized
// comment prefix remain discoverable without rewriting their user data.
export const BOOKMARK_TAG = 'Bookmark';
export const isLegacyReaderBookmark = annotation => annotation?.type === 'note'
    && /^(?:Lesezeichen|Bookmark)\s*·\s*/i.test(annotation.comment || '');
export const hasBookmarkTag = annotation => annotation?.type === 'note'
    && Array.isArray(annotation.tags)
    && annotation.tags.some(tag => String(tag?.name ?? tag ?? '').trim().toLowerCase() === 'bookmark');
export const isReaderBookmark = annotation => annotation?.type === 'note'
    && (hasBookmarkTag(annotation) || isLegacyReaderBookmark(annotation));
export const removeLegacyBookmarkPrefix = comment =>
    String(comment || '').replace(/^(?:Lesezeichen|Bookmark)\s*·\s*/i, '');
// A generated marker may be deleted on a second corner tap. Match the
// timestamp against the annotation creation date, not a loose date regex:
// comments containing user text must always be preserved.
export function bookmarkTimestamp(date,locale,format) {
    if (format === 'iso') return date.toISOString().slice(0,16).replace('T',' ')+' UTC';
    if (format === 'de' || format === 'us') return new Intl.DateTimeFormat(format === 'de' ? 'de-DE':'en-US',
        {year:'numeric',month:'2-digit',day:'2-digit',hour:format==='de'?'2-digit':'numeric',minute:'2-digit'}).format(date).replace(',','');
    return new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'}).format(date);
}

export function isGeneratedBookmarkComment(annotation, locale) {
    if (!isReaderBookmark(annotation)) return false;
    const comment = String(annotation.comment || '').trim().replace(/\s+/g, ' ');
    if (!/^(?:Lesezeichen|Bookmark)\s*·\s*/i.test(comment)) return false;
    const date = new Date(annotation.dateCreated);
    if (!Number.isFinite(date.getTime())) return false;
    const value = removeLegacyBookmarkPrefix(comment);
    for (const delta of [-60000,0,60000]) {
        const d = new Date(date.getTime()+delta);
        for (const format of ['iso','de','us']) {
            if (value === bookmarkTimestamp(d,locale,format).replace(/\s+/g,' ')) return true;
        }
        const pad = n => String(n).padStart(2,'0');
        const local = d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+' '+pad(d.getHours())+':'+pad(d.getMinutes());
        if (value === local) return true;
    }
    const languages = [...new Set([locale, 'de-DE', 'en-US', 'en-GB'].filter(Boolean))];
    // Creation and comment formatting can straddle a minute boundary.
    for (const language of languages) {
        for (const delta of [-60000, 0, 60000]) {
            const formatted = new Intl.DateTimeFormat(language,
                { dateStyle: 'short', timeStyle: 'short' }).format(new Date(date.getTime() + delta));
            if (comment === (String(annotation.comment || '').match(/^\s*(Lesezeichen|Bookmark)/i)?.[1] + ' · ' + formatted)
                    .replace(/\s+/g, ' ')) return true;
        }
    }
    return false;
}

// Decide whether the corner shortcut may delete its marker. Untouched
// bookmark-only notes are disposable; edited notes and other tags are not.
export function bookmarkToggleOff(annotation, locale) {
    const tags = (annotation?.tags || []).filter(
        tag => String(tag?.name ?? tag).trim().toLowerCase() !== 'bookmark');
    if (tags.length === 0 && isGeneratedBookmarkComment(annotation, locale)) {
        return { delete: true };
    }
    return {
        delete: false,
        changes: {
            tags,
            comment: isLegacyReaderBookmark(annotation)
                ? removeLegacyBookmarkPrefix(annotation.comment)
                : annotation.comment
        }
    };
}

export const isBlackReaderBookmark = annotation => isReaderBookmark(annotation)
    && /^#000000$/i.test(annotation.color || '');
export const BOOKMARK_FLAG_PATH = 'M0 0h14v20l-7-4.5-7 4.5z';

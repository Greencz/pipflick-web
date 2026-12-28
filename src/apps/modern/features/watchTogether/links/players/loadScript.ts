const scripts = new Map<string, Promise<void>>();

/** Loads the code of a video site once. */
export const loadScript = (src: string) => {
    let script = scripts.get(src);
    if (!script) {
        script = new Promise<void>((resolve, reject) => {
            const tag = document.createElement('script');
            tag.src = src;
            tag.async = true;
            tag.onload = () => resolve();
            tag.onerror = () => {
                scripts.delete(src);
                tag.remove();
                reject(new Error('script'));
            };
            document.head.append(tag);
        });
        scripts.set(src, script);
    }
    return script;
};

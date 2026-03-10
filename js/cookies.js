const Cookies = {
    set(name, value, days = 365) {
        const expires = new Date(Date.now() + days * 864e5).toUTCString();
        document.cookie =
            `${encodeURIComponent(name)}=${encodeURIComponent(JSON.stringify(value))}` +
            `; expires=${expires}; path=/; SameSite=Lax`;
    },


    get(name) {
        const entry = document.cookie
            .split('; ')
            .find(row => row.startsWith(encodeURIComponent(name) + '='));
        if (!entry) return null;
        try {
            return JSON.parse(decodeURIComponent(entry.split('=').slice(1).join('=')));
        } catch {
            return null;
        }
    },


    remove(name) {
        document.cookie =
            `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
    }
};

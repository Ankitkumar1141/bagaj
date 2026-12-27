export const selfHosted = import.meta.env.MODE === "self-host";
export const instanceOrigin = selfHosted ? window.location.origin : "https://bagaj.io";

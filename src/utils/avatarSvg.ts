export const getAvatarSvg = (name: string, size = 120) => {
    const colors = ["#E76F51", "#F4A261", "#E9C46A", "#2A9D8F", "#264653"];

    const getHash = (str: string) => {
        let hash = 0;
        for (let i = 0; i < str.length; i++) {
            hash = str.charCodeAt(i) + ((hash << 5) - hash);
        }
        return Math.abs(hash);
    };

    const hash = getHash(name);
    const color1 = colors[hash % colors.length];
    const color2 = colors[(hash + 1) % colors.length];
    const color3 = colors[(hash + 2) % colors.length];

    const cx = size / 2;
    const cy = size / 2;

    // Beam-like loose SVG construction
    const svg = `
    <svg viewBox="0 0 ${size} ${size}" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="${size}" height="${size}" fill="${color1}"/>
      <rect x="0" y="0" width="${size}" height="${size}" transform="translate(${hash % 20 - 10} ${hash % 20 - 10}) rotate(${hash % 360} ${cx} ${cy})" fill="${color2}" fill-opacity="0.5"/>
      <circle cx="${cx}" cy="${cy}" r="${size / 2.5}" fill="${color3}" transform="translate(${hash % 30 - 15} ${hash % 30 - 15})"/>
      <path d="M0 ${size} C ${size * 0.2} ${size} ${size * 0.8} 0 ${size} 0 L ${size} ${size} Z" fill="${color1}" fill-opacity="0.4"/>
    </svg>
  `.trim();

    // Encode to data URI
    return `data:image/svg+xml;base64,${typeof window !== 'undefined' ? window.btoa(svg) : Buffer.from(svg).toString('base64')}`;
};

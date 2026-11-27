// Hyper-Refined Cowrie Shell SVG & 3D Physics Toss Renderer
class CowrieRenderer {
    static getOpenCowrieSVG() {
        // Mouth Up (Open Aperture with carved teeth and porcelain luster)
        return `
        <svg class="cowrie-svg mouth-up" viewBox="0 0 100 64" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <radialGradient id="shellPorcelain" cx="48%" cy="40%" r="55%">
                    <stop offset="0%" stop-color="#ffffff"/>
                    <stop offset="35%" stop-color="#fbf4e6"/>
                    <stop offset="70%" stop-color="#e2cca6"/>
                    <stop offset="92%" stop-color="#be9e71"/>
                    <stop offset="100%" stop-color="#8a6941"/>
                </radialGradient>
                <radialGradient id="apertureShadow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stop-color="#1f1107"/>
                    <stop offset="75%" stop-color="#382110"/>
                    <stop offset="100%" stop-color="#5a381d"/>
                </radialGradient>
                <linearGradient id="toothGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#ffffff"/>
                    <stop offset="70%" stop-color="#faebd7"/>
                    <stop offset="100%" stop-color="#dfcfb2"/>
                </linearGradient>
                <filter id="softGlow" x="-10%" y="-10%" width="120%" height="120%">
                    <feDropShadow dx="1" dy="3" stdDeviation="2.5" flood-color="#000" flood-opacity="0.45"/>
                </filter>
            </defs>

            <!-- Shell Outer Base -->
            <ellipse cx="50" cy="32" rx="46" ry="27" fill="url(#shellPorcelain)" filter="url(#softGlow)"/>
            
            <!-- Marginal Callus (Thickened side rims characteristic of cowries) -->
            <path d="M 8 32 C 12 12, 88 12, 92 32 C 88 52, 12 52, 8 32 Z" fill="none" stroke="#d5be96" stroke-width="2.5" opacity="0.6"/>
            <ellipse cx="50" cy="32" rx="41" ry="21" fill="none" stroke="#aa8758" stroke-width="1.2" opacity="0.4"/>

            <!-- Deep Interior Aperture Slit -->
            <path d="M 15 32 Q 32 28, 50 31.5 Q 68 35, 85 32 Q 68 28.5, 50 32.5 Q 32 36, 15 32 Z" fill="url(#apertureShadow)"/>

            <!-- Fine Carved Teeth - Top Lip (Columellar Margin) -->
            <g stroke="url(#toothGradient)" stroke-width="2.2" stroke-linecap="round">
                <line x1="20" y1="26" x2="21" y2="31"/>
                <line x1="25" y1="25" x2="26" y2="31"/>
                <line x1="30" y1="24.5" x2="31" y2="31.2"/>
                <line x1="35" y1="24" x2="36" y2="31.5"/>
                <line x1="40" y1="24" x2="41" y2="31.7"/>
                <line x1="45" y1="24" x2="45.5" y2="32"/>
                <line x1="50" y1="24.2" x2="50.5" y2="32.2"/>
                <line x1="55" y1="24.5" x2="55.5" y2="32.5"/>
                <line x1="60" y1="25" x2="60.5" y2="32.5"/>
                <line x1="65" y1="25.5" x2="65.5" y2="32.3"/>
                <line x1="70" y1="26" x2="70.5" y2="32"/>
                <line x1="75" y1="27" x2="75" y2="31.8"/>
                <line x1="80" y1="28" x2="79.5" y2="31.5"/>
            </g>

            <!-- Fine Carved Teeth - Bottom Lip (Outer Labrum) -->
            <g stroke="url(#toothGradient)" stroke-width="2.2" stroke-linecap="round">
                <line x1="22" y1="38" x2="22.5" y2="33"/>
                <line x1="27" y1="39" x2="27.5" y2="33.2"/>
                <line x1="32" y1="39.5" x2="32.5" y2="33.5"/>
                <line x1="37" y1="40" x2="37.5" y2="33.7"/>
                <line x1="42" y1="40" x2="42.5" y2="34"/>
                <line x1="47" y1="40" x2="47" y2="34"/>
                <line x1="52" y1="39.8" x2="52" y2="34"/>
                <line x1="57" y1="39.5" x2="57" y2="33.8"/>
                <line x1="62" y1="39" x2="62" y2="33.5"/>
                <line x1="67" y1="38.5" x2="67" y2="33.2"/>
                <line x1="72" y1="38" x2="72" y2="33"/>
                <line x1="77" y1="37" x2="76.5" y2="32.8"/>
            </g>

            <!-- Porcelain Gloss Sheen -->
            <ellipse cx="38" cy="18" rx="18" ry="4.5" fill="#ffffff" opacity="0.65" transform="rotate(-6 38 18)"/>
            <ellipse cx="64" cy="45" rx="14" ry="3" fill="#ffffff" opacity="0.35" transform="rotate(4 64 45)"/>
        </svg>`;
    }

    static getClosedCowrieSVG() {
        // Mouth Down (Glossy Domed Dorsum with Gold Ring Cowrie Pattern)
        return `
        <svg class="cowrie-svg mouth-down" viewBox="0 0 100 64" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <radialGradient id="dorsalPorcelain" cx="45%" cy="36%" r="58%">
                    <stop offset="0%" stop-color="#ffffff"/>
                    <stop offset="30%" stop-color="#fdf8ed"/>
                    <stop offset="65%" stop-color="#e8d5b5"/>
                    <stop offset="88%" stop-color="#be9d6e"/>
                    <stop offset="100%" stop-color="#7a552c"/>
                </radialGradient>
                <radialGradient id="goldRingGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="70%" stop-color="transparent"/>
                    <stop offset="88%" stop-color="#e6a122" stop-opacity="0.8"/>
                    <stop offset="100%" stop-color="#b8720e" stop-opacity="0.9"/>
                </radialGradient>
                <filter id="domeShadow" x="-10%" y="-10%" width="120%" height="120%">
                    <feDropShadow dx="1.5" dy="4" stdDeviation="3" flood-color="#000" flood-opacity="0.5"/>
                </filter>
            </defs>

            <!-- Smooth Polished Convex Dome -->
            <ellipse cx="50" cy="32" rx="46" ry="27" fill="url(#dorsalPorcelain)" filter="url(#domeShadow)"/>

            <!-- Natural Golden Ring Motif (Monetaria Annulus / Traditional Sacred Cowrie) -->
            <ellipse cx="50" cy="32" rx="33" ry="17" fill="none" stroke="#d4942b" stroke-width="2.8" opacity="0.75" stroke-dasharray="8 4 14 3"/>
            <ellipse cx="50" cy="32" rx="33" ry="17" fill="none" stroke="#f6c257" stroke-width="1.2" opacity="0.6"/>

            <!-- Subtle Organic Micro-Speckles -->
            <g fill="#936d3c" opacity="0.45">
                <circle cx="28" cy="27" r="1.3"/>
                <circle cx="34" cy="38" r="1.5"/>
                <circle cx="44" cy="23" r="1.2"/>
                <circle cx="58" cy="24" r="1.4"/>
                <circle cx="68" cy="34" r="1.6"/>
                <circle cx="62" cy="41" r="1.3"/>
                <circle cx="50" cy="42" r="1.5"/>
                <circle cx="25" cy="35" r="1.1"/>
                <circle cx="72" cy="26" r="1.2"/>
            </g>

            <!-- Brilliant Porcelain Gloss Highlight -->
            <ellipse cx="40" cy="20" rx="20" ry="6" fill="#ffffff" opacity="0.75" transform="rotate(-8 40 20)"/>
            <ellipse cx="36" cy="19" rx="8" ry="2.5" fill="#ffffff" opacity="0.9" transform="rotate(-8 36 19)"/>
        </svg>`;
    }

    static renderContainer(containerEl, states, animate = false) {
        if (!containerEl) return;
        containerEl.innerHTML = '';
        
        states.forEach((val, index) => {
            const shellWrap = document.createElement('div');
            shellWrap.className = 'cowrie-shell-wrapper';
            shellWrap.setAttribute('data-state', val === 1 ? 'up' : 'down');
            
            // Random slight natural rotation offset (-22 to +22 deg)
            const randomRot = (Math.random() * 44 - 22).toFixed(1);
            shellWrap.style.transform = `rotate(${randomRot}deg)`;

            shellWrap.innerHTML = val === 1 ? this.getOpenCowrieSVG() : this.getClosedCowrieSVG();

            if (animate) {
                shellWrap.classList.add('toss-anim');
                shellWrap.style.animationDelay = `${index * 0.045}s`;
            }

            containerEl.appendChild(shellWrap);
        });
    }
}

window.CowrieRenderer = CowrieRenderer;

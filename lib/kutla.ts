const RENKLER = ['#c93a22', '#ffc24b', '#0b5c63', '#2b4fc7', '#7a2e5d']

// Teslim tamamlanınca kısa bir konfeti gösterir. Hareketi azaltan kullanıcılarda çalışmaz.
export function kutla() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (let i = 0; i < 70; i++) {
    const parca = document.createElement('span')
    parca.className = 'konfeti'
    parca.style.background = RENKLER[i % RENKLER.length]
    document.body.append(parca)

    const aci = Math.random() * Math.PI * 2
    const guc = 120 + Math.random() * 300
    const x = Math.cos(aci) * guc
    const y = Math.sin(aci) * guc * 0.7 - 120
    const donus = Math.random() * 900 - 450
    const hareket = parca.animate(
      [
        { transform: 'translate(0, 0)', opacity: 1 },
        { transform: `translate(${x}px, ${y}px) rotate(${donus / 2}deg)`, opacity: 1, offset: 0.35, easing: 'ease-in' },
        { transform: `translate(${x * 1.25}px, ${y + 480}px) rotate(${donus}deg)`, opacity: 0 },
      ],
      { duration: 1700 + Math.random() * 900, easing: 'cubic-bezier(0.1, 0.8, 0.3, 1)' },
    )
    hareket.onfinish = () => parca.remove()
  }
}

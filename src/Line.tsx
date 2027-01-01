/** Le site est plein : la place dans la file, et de quoi jouer en attendant. */
export const Line = ({ place, onLeave }: { place: number; onLeave: () => void }) => (
  <section className="line-up">
    <p className="rank" role="status"><b>{place}<sup>{place === 1 ? 'er' : 'e'}</sup></b> dans la file</p>
    <p>Beaucoup de monde joue en ce moment. Ta partie en ligne s’ouvrira dès qu’une place se libère.</p>
    <p className="soft">Tu peux aller ailleurs sur le site : ta place dans la file est gardée, et on te prévient.</p>
    <div className="row"><a className="button main" href="#double">Jouer contre ton double</a><a className="button" href="#seance">Faire ma séance</a></div>
    <button className="link" onClick={onLeave}>Quitter la file</button>
  </section>
)

const PATHS = {
  knight: 'M7 20h11M8 20c0-5 5-6 4-10l-4 3-3-2 5-6V3l3 2c4 1 5 5 5 9v6',
  puzzle: 'M4 9h4a2.5 2.5 0 1 1 5 0h4v4a2.5 2.5 0 1 1 0 5v3H4z',
  search: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.500 15.500 21 21',
  book: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14',
  rules: 'M9 4h6v2.500H9zM12 6.500v3M7.500 12.500h9M9.500 12.500c0 3-1 4.500-2.500 6h10c-1.500-1.500-2.500-3-2.500-6M9 9.500h6v3H9z',
  gear: 'M4 7h9m4 0h3M4 17h3m4 0h9M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  bot: 'M5 9h14v10H5zM12 9V4M9 13v2M15 13v2M2 13v3M22 13v3',
  duo: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 20c0-7 12-7 12 0M16 14c4 0 6 2 6 6',
  friend: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20c0-8 14-8 14 0M19 8v6M16 11h6',
  board: 'M4 4h16v16H4zM12 4v16M4 12h16',
  hand: 'M12 3v18M3 12h18M12 3 9 6M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3',
}
export const Icon = ({ name }: { name: keyof typeof PATHS }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden><path d={PATHS[name]} /></svg>

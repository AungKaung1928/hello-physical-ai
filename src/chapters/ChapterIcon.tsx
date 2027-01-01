const paths = [
  'M3 21h12m-9 0 2-7 6-4-5-5L5 9m8 1 5 3 3-3m-4 3 1 4',
  'M4 9a9 9 0 1 1 1 9M4 3v6h6m0 0 6 4-6 4z',
  'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6',
  'M4 20V9m5 11V4m6 16v-8m5 8V7',
  'M2 7h5l4 9h5l5-9m-19 9h5l4-9h5l5 9',
  'M12 3v18M3 8h6m-3-3 3 3-3 3m15 5h-6m3-3-3 3 3 3',
  'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  'M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 13h6',
  'M4 3h12v7m-6 11H4V3m4 5h4m-4 4h2m9 6 3 3m-2-6a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10',
  'M3 12h3l3-9 5 18 3-9h4',
  'M3 4v16h18M6 15l4-5 4 2 6-8m-5 0h5v5',
]
export function ChapterIcon({index}:{index:number}) {
  return <svg className="chapter-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={paths[index]}/></svg>
}

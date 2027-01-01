import type { Episode, Shownote } from './types'

export type SearchRow = {
    e_id: number
    e_title: string
    e_link: string
    pubDate: string
    s_id: number | null
    s_title: string | null
    s_link: string | null
}

function normalizeEpisodeLink(link: string): string {
    return link.startsWith('/') ? `https://rebuild.fm${link}` : link
}

/**
 * Aggregate flat SQL result rows into episodes with nested shownotes (order preserved by query order).
 *
 * The source data may contain duplicate episode rows for the same episode
 * (same title and pubDate, but different ids and link spellings such as
 * "https://rebuild.fm/320" vs "/320"). Group by title + pubDate
 * instead of id so those rows merge into one episode, and deduplicate
 * shownotes by title + link so the union of both copies is shown once.
 */
export function aggregateEpisodesFromRows(rows: SearchRow[]): Episode[] {
    const episodeMap = new Map<string, Episode>()
    const shownoteKeys = new Map<string, Set<string>>()

    for (const e of rows) {
        const key = `${e.e_title}\0${e.pubDate}`
        let episode = episodeMap.get(key)
        if (!episode) {
            episode = {
                title: e.e_title,
                link: normalizeEpisodeLink(e.e_link),
                pubDate: e.pubDate,
                shownotes: [],
            }
            episodeMap.set(key, episode)
            shownoteKeys.set(key, new Set())
        } else if (!e.e_link.startsWith('/')) {
            // Prefer the absolute link over a relative duplicate.
            episode.link = e.e_link
        }

        if (e.s_id === null) {
            continue
        }
        const shownoteKey = `${e.s_title ?? ''}\0${e.s_link ?? ''}`
        const seen = shownoteKeys.get(key)!
        if (seen.has(shownoteKey)) {
            continue
        }
        seen.add(shownoteKey)
        const shownote: Shownote = {
            title: e.s_title,
            link: e.s_link,
        }
        episode.shownotes.push(shownote)
    }

    return Array.from(episodeMap.values())
}

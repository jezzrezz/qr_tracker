import { mongo } from '@/lib/db';

// GET /api/notes?tag=momentum
// NoSQL access pattern 2: most recent notes with a tag (served by the tag_feed index),
// plus how many notes use each tag (for the "research themes" chart).
export async function GET(req: Request) {
  const tag = new URL(req.url).searchParams.get('tag');
  const notes = (await mongo()).collection('research_notes');

  const recent = await notes
    .find(tag ? { tags: tag } : {})
    .sort({ created_at: -1 })
    .limit(20)
    .toArray();

  const tagCounts = await notes
    .aggregate([
      { $unwind: '$tags' },                                // one row per (note, tag)
      { $group: { _id: '$tags', count: { $sum: 1 } } },    // count notes per tag
      { $sort: { count: -1 } },
    ])
    .toArray();

  return Response.json({ recent, tagCounts });
}

// POST /api/notes  { idea_id, type, text, tags }  -> writes a new notebook entry to MongoDB
export async function POST(req: Request) {
  const b = await req.json();
  const doc = {
    idea_id: Number(b.idea_id),
    type: b.type || 'observation',
    author: b.author || 'Jesse Fisher',
    tags: b.tags || [],
    text: b.text,
    created_at: new Date(),
  };
  const result = await (await mongo()).collection('research_notes').insertOne(doc);
  return Response.json({ ...doc, _id: result.insertedId }, { status: 201 });
}

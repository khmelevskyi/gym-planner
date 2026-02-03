import { useState } from 'react';
import { useExercises, useTags } from '@/hooks';
import { createExercise, updateExercise, deleteExercise, createTag } from '@/db/repositories/exercise.repo';
import type { Exercise, Tag } from '@/types';

export function ExercisesScreen() {
  const exercises = useExercises();
  const tags = useTags();
  const [showForm, setShowForm] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredExercises = exercises?.filter((ex) =>
    ex.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSave = async (data: { name: string; description: string; tagIds: string[] }) => {
    if (editingExercise) {
      await updateExercise({ id: editingExercise.id, ...data });
    } else {
      await createExercise(data);
    }
    setShowForm(false);
    setEditingExercise(null);
  };

  const handleEdit = (exercise: Exercise) => {
    setEditingExercise(exercise);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Delete this exercise?')) {
      await deleteExercise(id);
    }
  };

  if (showForm) {
    return (
      <ExerciseForm
        exercise={editingExercise}
        tags={tags ?? []}
        onSave={handleSave}
        onCancel={() => {
          setShowForm(false);
          setEditingExercise(null);
        }}
      />
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">Exercises</h1>
        <button onClick={() => setShowForm(true)} className="btn-primary">
          + Add
        </button>
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search exercises..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        className="input"
      />

      {/* Exercise list */}
      {!filteredExercises?.length ? (
        <EmptyState onAdd={() => setShowForm(true)} />
      ) : (
        <div className="space-y-2">
          {filteredExercises.map((exercise) => (
            <ExerciseItem
              key={exercise.id}
              exercise={exercise}
              tags={tags ?? []}
              onEdit={() => handleEdit(exercise)}
              onDelete={() => handleDelete(exercise.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// --- Sub-components ---

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="card text-center py-12 space-y-4">
      <div className="text-5xl">🏋️</div>
      <div>
        <h2 className="text-xl font-semibold text-white">No Exercises Yet</h2>
        <p className="text-gray-400 mt-1">Add your first exercise to get started</p>
      </div>
      <button onClick={onAdd} className="btn-primary">
        Add Exercise
      </button>
    </div>
  );
}

interface ExerciseItemProps {
  exercise: Exercise;
  tags: Tag[];
  onEdit: () => void;
  onDelete: () => void;
}

function ExerciseItem({ exercise, tags, onEdit, onDelete }: ExerciseItemProps) {
  const exerciseTags = tags.filter((t) => exercise.tagIds.includes(t.id));

  return (
    <div className="card flex items-center gap-4">
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-white truncate">{exercise.name}</h3>
        {exerciseTags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1">
            {exerciseTags.map((tag) => (
              <span
                key={tag.id}
                className="badge bg-surface-600 text-gray-300"
                style={tag.color ? { backgroundColor: `${tag.color}20`, color: tag.color } : undefined}
              >
                {tag.name}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <button onClick={onEdit} className="btn-ghost p-2" aria-label="Edit">
          <EditIcon />
        </button>
        <button onClick={onDelete} className="btn-ghost p-2 text-danger" aria-label="Delete">
          <TrashIcon />
        </button>
      </div>
    </div>
  );
}

interface ExerciseFormProps {
  exercise: Exercise | null;
  tags: Tag[];
  onSave: (data: { name: string; description: string; tagIds: string[] }) => void;
  onCancel: () => void;
}

function ExerciseForm({ exercise, tags, onSave, onCancel }: ExerciseFormProps) {
  const [name, setName] = useState(exercise?.name ?? '');
  const [description, setDescription] = useState(exercise?.description ?? '');
  const [selectedTags, setSelectedTags] = useState<string[]>(exercise?.tagIds ?? []);
  const [newTagName, setNewTagName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({ name: name.trim(), description: description.trim(), tagIds: selectedTags });
  };

  const handleAddTag = async () => {
    if (!newTagName.trim()) return;
    const tag = await createTag(newTagName.trim());
    setSelectedTags([...selectedTags, tag.id]);
    setNewTagName('');
  };

  const toggleTag = (tagId: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  return (
    <div className="p-4 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">
          {exercise ? 'Edit Exercise' : 'New Exercise'}
        </h1>
        <button onClick={onCancel} className="btn-ghost">
          Cancel
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Barbell Bench Press"
            className="input"
            autoFocus
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">
            Description (optional)
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Form notes, cues, etc."
            className="input min-h-[100px] resize-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2">Tags</label>
          <div className="flex flex-wrap gap-2 mb-3">
            {tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.id)}
                className={`badge cursor-pointer transition-colors ${
                  selectedTags.includes(tag.id)
                    ? 'bg-accent text-white'
                    : 'bg-surface-600 text-gray-300 hover:bg-surface-500'
                }`}
              >
                {tag.name}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="New tag..."
              className="input flex-1"
            />
            <button type="button" onClick={handleAddTag} className="btn-secondary">
              Add
            </button>
          </div>
        </div>

        <button type="submit" className="btn-primary w-full">
          {exercise ? 'Save Changes' : 'Create Exercise'}
        </button>
      </form>
    </div>
  );
}

// Icons
function EditIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}


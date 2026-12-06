// Use the user's own words; no inferred category, venue, or other details.
export const activityDisplayTitle = (description: string, customTitle = '') => {
  if (customTitle.trim()) return customTitle.trim();
  const words = description.trim().replace(/\s+/g, ' ').split(' ').slice(0, 8).join(' ');
  if (words.length <= 60) return words;
  const shortened = words.slice(0, 60);
  const boundary = shortened.lastIndexOf(' ');
  return boundary >= 3 ? shortened.slice(0, boundary) : shortened;
};

export const activityDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

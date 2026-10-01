/**
 * Generates a unique user ID that resets daily based on current date
 * Format: YYYY-MM-DD_randomString
 */
export function generateDailyUserId(): string {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const randomString = Math.random().toString(36).substring(2, 15);
  return `${today}_${randomString}`;
}

/**
 * Gets or creates a user ID, ensuring it's valid for today
 */
export function getUserId(): string {
  const today = new Date().toISOString().split('T')[0];
  const storedUserId = localStorage.getItem('timer_user_id');
  
  // Check if stored user ID exists and is from today
  if (storedUserId && storedUserId.startsWith(today)) {
    return storedUserId;
  }
  
  // Generate new user ID for today
  const newUserId = generateDailyUserId();
  localStorage.setItem('timer_user_id', newUserId);
  return newUserId;
}

/**
 * Extracts the date from a user ID
 */
export function getDateFromUserId(userId: string): string | null {
  const parts = userId.split('_');
  return parts[0] || null;
}

/**
 * Checks if a user ID is valid for today
 */
export function isUserIdValidForToday(userId: string): boolean {
  const today = new Date().toISOString().split('T')[0];
  return userId.startsWith(today);
}


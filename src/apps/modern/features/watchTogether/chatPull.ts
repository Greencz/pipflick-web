/** Part of the way after which the chat opens or closes by itself. */
const DECIDE_AT = 0.2;

/** Whether the chat stays open when the movement ends. */
export const shouldStayOpen = (wasOpen: boolean, pulled: number) => (wasOpen ? pulled > 1 - DECIDE_AT : pulled > DECIDE_AT);

/** How high the chat below the film is. The film keeps the rest. */
export const getChatHeight = (width: number, height: number) => (
    Math.round(width > height ? Math.min(height * 0.42, 360) : Math.min(height * 0.58, 480))
);

/** On a phone held sideways there is no room below the film. */
export const isSideOnly = (width: number, height: number) => width > height && height < 500;

/** From this width on, there is room for both ways. */
export const hasRoomForSide = (width: number, height: number) => width >= 800 || isSideOnly(width, height);

export const getChatWidth = (windowWidth: number) => Math.round(Math.min(Math.max(windowWidth * 0.28, 280), 380));

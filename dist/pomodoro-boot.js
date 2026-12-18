import { initPomodoro } from './pomodoro.js?v=6';
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPomodoro);
else initPomodoro();

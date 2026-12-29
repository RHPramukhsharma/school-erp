// One line-icon set: 24px grid, 1.5 stroke, round caps.
const mk = d => function I(props) {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{d}</svg>;
};
export const IGrid = mk(<><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>);
export const IInbox = mk(<><path d="M3.5 13.5 6 5h12l2.5 8.5" /><path d="M3.5 13.5V19h17v-5.5h-5a3.5 3.5 0 0 1-7 0z" /></>);
export const IUserPlus = mk(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 19.5c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /><path d="M18.5 8v6M15.5 11h6" /></>);
export const IUsers = mk(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 19.5c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" /><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c1.8.7 3 2.4 3.5 4.7" /></>);
export const IWallet = mk(<><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 9.5h18M16.5 14h1.5" /></>);
export const ICheck = mk(<><rect x="3.5" y="4.5" width="17" height="16" rx="2.5" /><path d="M3.5 9h17M8 2.5v4M16 2.5v4M8.5 14.5l2.3 2.3 4.7-4.6" /></>);
export const ICert = mk(<><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 11h7M9 14.5h5" /><circle cx="15.5" cy="18.5" r="1.5" /></>);
export const IGear = mk(<><circle cx="12" cy="12" r="3" /><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" /></>);
export const IShield = mk(<><path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6z" /><path d="m8.8 12.2 2.2 2.2 4.3-4.3" /></>);
export const IHome = mk(<><path d="M3.5 10.5 12 3.5l8.5 7" /><path d="M5.5 9v11h13V9M10 20v-5.5h4V20" /></>);
export const IBook = mk(<><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" /><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5" /></>);

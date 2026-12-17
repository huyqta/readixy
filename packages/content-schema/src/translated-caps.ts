/**
 * Từ tiếng Anh viết hoa nhưng KHÔNG phải tên riêng giữ nguyên khi dịch: xưng hô, tước vị, tháng, thứ,
 * quốc tịch, tôn giáo… Người dịch đổi chúng ("Madame" → "Công nương", "Dauphin" → "Thái tử",
 * "French" → "Pháp"), nên dùng làm "mỏ neo" chỉ sinh báo động giả.
 */
export const TRANSLATED_CAPS: ReadonlySet<string> = new Set(
  (
    // xưng hô, tước vị, chức danh
    "Mr Mrs Miss Ms Dr Sir Madam Madame Mademoiselle Monsieur Messieurs Monseigneur Sire Signor Signora Senor Señor Senora Señora " +
    "Don Dona Doña Herr Frau Fraulein Lady Lord Lords Ladies King Queen Kings Queens Prince Princess Duke Duchess Count Countess " +
    "Comte Comtesse Vicomte Vicomtesse Baron Baroness Marquis Marquise Marchioness Earl Emperor Empress Czar Tsar Sultan Pasha " +
    "Dauphin Dauphine Chevalier Majesty Majesties Highness Excellency Eminence Lordship Ladyship Grace Reverence Holiness " +
    "Father Mother Brother Sister Uncle Aunt Cousin Grandfather Grandmother Captain Colonel General Major Lieutenant Sergeant " +
    "Corporal Admiral Commander Governor President Doctor Professor Master Mistress Judge Squire Saint St Pope Cardinal Bishop " +
    "Archbishop Abbe Abbé Abbot Priest Monk Friar Nun Rabbi Sheriff Mayor Senator Minister Chancellor " +
    // Thượng đế, tôn giáo
    "God Gods Lord Heaven Heavens Hell Christ Christian Christians Christianity Catholic Catholics Protestant Bible Scripture Gospel Church " +
    // tháng, thứ
    "January February March April June July August September October November December " +
    "Monday Tuesday Wednesday Thursday Friday Saturday Sunday " +
    // quốc tịch, ngôn ngữ
    "English Englishman Englishmen French Frenchman Frenchmen German Germans Spanish Spaniard Spaniards Italian Italians American " +
    "Americans British Russian Russians Dutch Greek Greeks Roman Romans Latin Irish Scotch Scottish Welsh Swiss Portuguese Polish " +
    "European Europeans African Asian Indian Indians Chinese Japanese Turkish Turk Turks Egyptian Egyptians Jewish Jew Jews Arab Arabs " +
    "Persian Persians Hebrew Norman Normans Saxon Saxons Celtic Gaelic Austrian Prussian Hungarian Swedish Danish Norwegian " +
    // đơn vị/khái niệm hay viết hoa
    "North South East West Northern Southern Eastern Western Street Road Square Church Palace Castle River Mount Lake Sea Ocean Island"
  ).split(" "),
);

import {React} from "react";

const languages = [
  { value: "", label: "Language" },
  { value: "af", label: "Afrikaans" },
  { value: "sq", label: "Albanian - (Shqip)" },
  { value: "am", label: "Amharic - (አማርኛ)" },
  { value: "ar", label: "Arabic - (العربية)" },
  { value: "an", label: "Aragonese - (Aragonés)" },
  { value: "hy", label: "Armenian - (Հայերեն)" },
  { value: "ast", label: "Asturian - (Asturianu)" },
  { value: "ay", label: "Aymara - (Aymar aru)" },
  { value: "az", label: "Azerbaijani - (Azərbaycan dili)" },
  { value: "eu", label: "Basque - (Euskara)" },
  { value: "be", label: "Belarusian - (Беларуская)" },
  { value: "bn", label: "Bengali - (বাংলা)" },
  { value: "brx", label: "Bodo - (बर')" },
  { value: "bs", label: "Bosnian - (Bosanski)" },
  { value: "br", label: "Breton - (Brezhoneg)" },
  { value: "bg", label: "Bulgarian - (Български)" },
  { value: "ca", label: "Catalan - (Català)" },
  { value: "ckb", label: "Central - Kurdish (کوردی)" },
  { value: "ce", label: "Chechen (Нохчийн мотт)" },
  { value: "zh", label: "Chinese (中文)" },
  { value: "zh-HK", label: "Chinese Hong Kong - (中文 - 香港)" },
  { value: "zh-CN", label: "Chinese Simplified - (中文简体)" },
  { value: "zh-TW", label: "Chinese Traditional - (中文繁體)" },
  { value: "co", label: "Corsican - (Corsu)" },
  { value: "hr", label: "Croatian - (Hrvatski)" },
  { value: "cs", label: "Czech - (Čeština)" },
  { value: "da", label: "Danish - (Dansk)" },
  { value: "dv", label: "Dhivehi - (ދިވެހި)" },
  { value: "nl", label: "Dutch (Nederlands)" },
  { value: "dz", label: "Dzongkha (རྫོང་ཁ)" },
  { value: "en", label: "English" },
  { value: "en-AU", label: "English (Australia)" },
  { value: "en-CA", label: "English (Canada)" },
  { value: "en-IN", label: "English (India)" },
  { value: "en-NZ", label: "English (New Zealand)" },
  { value: "en-ZA", label: "English (South Africa)" },
  { value: "en-GB", label: "English (United Kingdom)" },
  { value: "en-US", label: "English (United States)" },
  { value: "eo", label: "Esperanto" },
  { value: "et", label: "Estonian (Eesti)" },
  { value: "ee", label: "Ewe (Eʋegbe)" },
  { value: "fo", label: "Faroese - (Føroyskt)" },
  { value: "fil", label: "Filipino (Wikang Filipino)" },
  { value: "fi", label: "Finnish (Suomi)" },
  { value: "fr", label: "French (Français)" },
  { value: "fr-CA", label: "French Canada - (Français Canada)" },
  { value: "fr-FR", label: "French France - (Français France)" },
  { value: "fr-CH", label: "French Switzerland - (Français Suisse)" },
  { value: "gl", label: "Galician - (Galego)" },
  { value: "ka", label: "Georgian - (ქართული)" },
  { value: "de", label: "German - (Deutsch)" },
  { value: "de-AT", label: "German Austria - (Deutsch Österreich)" },
  { value: "de-DE", label: "German Germany - (Deutsch Deutschland)" },
  { value: "de-LI", label: "German Liechtenstein - (Deutsch Liechtenstein)" },
  { value: "de-CH", label: "German Switzerland - (Deutsch Schweiz)" },
  { value: "el", label: "Greek - (Ελληνικά)" },
  { value: "gn", label: "Guarani - (Avañe'ẽ)" },
  { value: "gu", label: "Gujarati - (ગુજરાતી)" },
  { value: "ha", label: "Hausa - (هَوُسَ)" },
  { value: "haw", label: "Hawaiian - (ʻŌlelo Hawaiʻi)" },
  { value: "he", label: "Hebrew - (עברית)" },
  { value: "hi", label: "Hindi - (हिन्दी)" },
  { value: "hu", label: "Hungarian - (Magyar)" },
  { value: "is", label: "Icelandic - (Íslenska)" },
  { value: "id", label: "Indonesian - (Bahasa Indonesia)" },
  { value: "ia", label: "Interlingua" },
  { value: "iu", label: "Inuktitut - (ᐃᓄᒃᑎᑐᑦ)" },
  { value: "ga", label: "Irish - (Gaeilge)" },
  { value: "it", label: "Italian - (Italiano)" },
  { value: "it-IT", label: "Italian Italy - (Italiano Italia)" },
  { value: "it-CH", label: "Italian Switzerland - (Italiano - Svizzera)" },
  { value: "ja", label: "Japanese - (日本語)" },
  // … continue for all remaining languages
];

const LanguageDropdown = ({ value, onChange }) => {

    /*const [selectedLanguage, setSelectedLanguage] = useState("en-GB");

    const handleChange = (e) => {
        setSelectedLanguage(e.target.value);
    };*/
  return (
    <select id="languages" 
            name="languages" 
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="form-select shadow appearance-none border border-gray-300 rounded-md w-full py-2 px-3 text-gray-700 leading text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            {languages.map((lang) => (
                <option key={lang.value}  value={lang.value}>
                    {lang.label}
                </option>
            ))}
    </select>
  );
};

export default LanguageDropdown;
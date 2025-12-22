const Termsofuse = () => {
    return (

        <div className="container mx-auto px-4 py-8">
            <div className="max-w-xxl mx-auto bg-white rounded-lg shadow-md p-8 text-left">
            <h1 className="text-3xl font-bold text-gray-900 pt-1" id="terms-of-use">Terms of Use</h1>
            <p className="text-end font-semibold text-gray-800 italic ">Last Updated: December 22, 2025</p>
            <h2 className="text-xl font-semibold text-gray-800 py-2">Use for Research Purposes</h2>
            <p>
            This platform is intended solely for research purposes under the research and development activities of the E.U. project <strong>ATRIUM</strong>, funded by the European Union under Grant Agreement No. 101132163. 
            </p>
            <p className="pt-2">
            Within the ATRIUM project, we explore the use of <strong>Automatic Speech Recognition (ASR)</strong> technology to support archaeologists in the field, enabling voice-based note-taking during excavation and related documentation tasks. The ASR system is used strictly within a research framework to evaluate usability, accuracy, and workflow integration for archaeological fieldwork. 
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Respectful Use</h2>
            <p>
            Users are expected to use the ASR system in a respectful and appropriate manner. While the system does not engage in conversation, all verbal input must comply with standards of respectful, non-discriminatory, and non-offensive language. Any attempt to misuse the system will result in revocation of access. 
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Appropriate Content</h2>
            <p>
            The system is to be used exclusively for research-related, fieldwork-relevant input. Users should avoid submitting personal data or any inappropriate, offensive, or irrelevant content. The recorded data are intended to support archaeological research and development of digital field tools only.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Privacy Statement</h2>

            <p>
            We take users’ privacy seriously. This privacy statement outlines how we collect, process, and protect the data generated during the use of the ASR system in the ATRIUM project.
            </p>

            <h4 className="text-lg font-semibold text-gray-800 py-2">Personal Information</h4>
            <p>
            To access the ASR system, users may be required to create an account using an email address and a pseudonymous username. We do not collect names or other directly identifying personal information. Users are strongly advised not to use their real names.
            </p>

            <h4 className="text-lg font-semibold text-gray-800 py-2">Voice Data and User Input</h4>
            <p>
            All audio input submitted to the system will be transcribed using ASR technology. These audio recordings and their transcriptions are stored securely. The data are stored on password-protected servers in compliance with GDPR requirements and institutional data protection policies.
            </p>
            <p className="pt-2">
            Users are strongly advised not to include any personal or identifiable information about themselves or others in their voice recordings. The recordings are intended strictly for capturing archaeological observations and notes.
            </p>

            <h2 className="text-lg font-semibold text-gray-800 py-2">Use of Data</h2>
            <p>
            Data collected through the ASR system are used exclusively for research and development in the context of the ATRIUM project. These data may be analyzed to improve ASR performance, assess field usability, and support scientific publications. No directly identifiable information will be published or disclosed without explicit user consent.
            </p>
            <p className="pt-2">
            Where appropriate, anonymized excerpts of transcriptions may be included in academic publications, conference presentations, public exhibitions, and other dissemination materials. Any shared datasets will be fully anonymized, free of personal data, and released under open science principles. 
            </p>
            <p className="pt-2">
            The audio recordings and the respective transcriptions will be made available through trustworthy repositories / infrastructures as datasets for research. No personal data will be included in the datasets. By agreeing to the current Terms of Use, users agree to the inclusion of their submitted recordings as parts of large multimodal datasets (audio and text), available for research purposes.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">User Rights </h2>
             <p>
                Participation in the ATRIUM project is voluntary. Users may stop using the system at any time and request the deletion of their data and associated recordings. They also have the right to: 
            </p>
            <ul className="py-2 pl-5 ml-4 list-disc">
                <li>Access their stored data</li>
                <li>Request corrections to inaccurate data</li>
                <li>Request deletion of their data</li>
                <li>Withdraw their data from further analysis</li>
            </ul>
            <p>To exercise these rights, users should contact the ATRIUM project team via the contact information provided during onboarding. </p>
            <h3 className="text-lg font-semibold text-gray-800 py-2">Legal Basis for Data Processing</h3>
            <p>Data are processed under Article 6(1)(e) of the General Data Protection Regulation (GDPR): processing is necessary for the performance of a task carried out in the public interest. Where applicable, special category data are processed under Article 9(2)(j): processing is necessary for scientific or historical research purposes. Appropriate safeguards have been implemented to protect all user data. </p>
            <h3 className="text-lg font-semibold text-gray-800 py-2">Funding </h3>
            <p>The ATRIUM project is funded by the European Union under Grant Agreement No. 101132163. The project investigates innovative digital tools for archaeological research.</p>
        </div>
    </div>
    )

}

export default Termsofuse;
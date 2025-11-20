const Termsofuse = () => {
    return (

        <div className="container mx-auto px-4 py-8">
            <div className="max-w-xxl mx-auto bg-white rounded-lg shadow-md p-8 text-left">
            <h1 className="text-3xl font-bold text-gray-900 pt-1" id="terms-of-use">Terms of Use</h1>
            <h2 className="text-xl font-semibold text-gray-800 py-2">Use for Research Purposes</h2>
            <p>
            This platform is intended solely for research purposes under the research and development activities of the E.U. project <strong>ATRIUM</strong>, funded by the European Union under Grant Agreement No. 101132163.
            </p>
            <p>
            Within the ATRIUM project, we explore the use of <strong>Automatic Speech Recognition (ASR)</strong> technology to support archaeologists in the field, enabling voice-based note-taking during excavation and related documentation tasks. The ASR system is used strictly within a research framework to evaluate usability, accuracy, and workflow integration for archaeological fieldwork.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Respectful Use</h2>
            <p>
            Users are expected to use the ASR system in a respectful and appropriate manner. While the system does not engage in conversation, all verbal input must comply with standards of respectful, non-discriminatory, and non-offensive language. Any attempt to misuse the system will result in revocation of access.
            </p>

            <h2>Appropriate Content</h2>
            <p>
            The system is to be used exclusively for research-related, fieldwork-relevant input. Users should avoid submitting personal data or any inappropriate, offensive, or irrelevant content. The recorded data are intended to support archaeological research and development of digital field tools only.
            </p>

            <h1 className="text-3xl font-bold text-gray-900 pt-3" id="privacy-statement">Privacy Statement</h1>

            <p>
            We take users’ privacy seriously. This privacy statement outlines how we collect, process, and protect the data generated during the use of the ASR system in the ATRIUM project.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Personal Information</h2>
            <p>
            To access the ASR system, users may be required to create an account using an email address and a pseudonymous username. We do not collect names or other directly identifying personal information. Users are strongly advised not to use their real names.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Voice Data and User Input</h2>
            <p>
            All audio input submitted to the system will be transcribed using ASR technology. These audio recordings and their transcriptions are stored securely and accessed only by authorized members of the ATRIUM research team. The data are stored on password-protected servers in compliance with GDPR requirements and institutional data protection policies.
            </p>
            <p>
            Users are strongly advised not to include any personal or identifiable information about themselves or others in their voice recordings. The recordings are intended strictly for capturing archaeological observations and notes.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Use of Data</h2>
            <p>
            Data collected through the ASR system, including audio recordings and their corresponding transcriptions, are used exclusively for research and development in the context of the ATRIUM project. These data may be analyzed to improve ASR performance, assess field usability, and support scientific publications.
            </p>
            <p>
            Anonymized audio/text pairs may be included in shared datasets for academic publications, conference presentations, public exhibitions, and other dissemination activities. Any datasets released will be fully anonymized, free of personally identifiable information, and will comply with open science principles. The datasets may be made available to the public, but only with explicit consent from users, and in accordance with the applicable data protection regulations.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Consent for Dataset Release</h2>
            <p>
                Users may be asked for explicit consent to include their audio recordings and corresponding transcriptions in a publicly accessible dataset. This dataset will be anonymized to ensure that no personally identifiable information is included. Users will be informed about the nature of the dataset, how it will be shared, and its intended purpose before giving their consent.
            </p>
            <p>
                If consent is granted, the data may be made available under open science principles, typically for research and academic purposes. Users can withdraw their consent at any time by contacting the ATRIUM project team.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Licensing and Dataset Access</h2>
            <p>
                Any publicly released dataset containing audio recordings and transcriptions will be shared under an open-access license. This allows researchers and other authorized users to access, use, and analyze the data for academic and non-commercial purposes. The dataset will be provided with clear usage guidelines to ensure compliance with ethical research practices.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Third-Party Access to Data</h2>
            <p>
                Data may be shared with external collaborators or research partners for academic purposes, but only after appropriate anonymization and under strict data protection measures. Third-party access will be governed by agreements that ensure the data is used solely for research purposes and in compliance with privacy and ethical standards.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">User Rights Regarding Data Release</h2>
            <p>
                Users have the right to request the removal of their data from any future releases of public datasets. If users do not wish for their audio/text pairs to be included in public datasets, they can exercise their right to opt-out by contacting the ATRIUM project team.
            </p>


            <h2 className="text-xl font-semibold text-gray-800 py-2">User Rights</h2>
            <p>
            Participation in the ATRIUM project is voluntary. Users may stop using the system at any time and request the deletion of their data and associated recordings. They also have the right to:
            </p>
            <ul>
            <li>Access their stored data</li>
            <li>Request corrections to inaccurate data</li>
            <li>Request deletion of their data</li>
            <li>Withdraw their data from further analysis</li>
            </ul>
            <p>
            To exercise these rights, users should contact the ATRIUM project team via the contact information provided during onboarding.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Legal Basis for Data Processing</h2>
            <p>
            Data are processed under Article 6(1)(e) of the General Data Protection Regulation (GDPR): processing is necessary for the performance of a task carried out in the public interest. Where applicable, special category data are processed under Article 9(2)(j): processing is necessary for scientific or historical research purposes. Appropriate safeguards have been implemented to protect all user data.
            </p>

            <h2 className="text-xl font-semibold text-gray-800 py-2">Funding</h2>
            <p>
            The ATRIUM project is funded by the European Union under Grant Agreement No. 101132163. The project investigates innovative digital tools for archaeological research.
            </p>
        </div>
    </div>
    )

}

export default Termsofuse;
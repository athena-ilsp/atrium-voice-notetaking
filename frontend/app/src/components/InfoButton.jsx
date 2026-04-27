
import { Info } from "lucide-react";
import Info1 from '../assets/Info1.png';
import Info2 from '../assets/Info2.png';
import Info3 from '../assets/Info3.png';
import {CircleDot} from "lucide-react";

export default function InfoButton({ title = "Information" ,isOpen, setIsOpen }) {
  //const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* The icon button */}
      <button 
        onClick={() => setIsOpen(true)} 
        className="info-btn mx-2"
        aria-label="More information"
      >
        <Info size={30} />
      </button>

      {/* Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center bg-black/50 justify-center backdrop-blur-sm" 
          onClick={() => setIsOpen(false)}>
          <div className="scroll-y-overflow bg-white  rounded-lg shadow-2xl 
                          max-w-3xl w-full mx-4 max-h-[90vh] 
                          overflow-hidden flex flex-col" 
              onClick={(e) => e.stopPropagation()}>
                <div class="flex items-center gap-2 justify-center">
                   <h2 className="text-2xl font-bold text-gray-900 mt-4">{title}</h2>
                </div>
              <div class="p-6 overflow-y-auto text-start m-4">                
                  <div className="text-gray-600 mb-2 bg-orange-100 p-2 rounded">In this manual, <b>“select”</b> refers to <b>clicking</b> on desktop or <b>tapping</b> on mobile.</div>                
                  <div className="text-gray-600 mb-2">Once you're logged in, you’ll be directed to the Results screen, where you will see a list of all existing context sheets you have recorded, displayed in a table format.  
                    The table includes an Annotated column indicating whether NER annotations have been automatically extracted for each sheet. </div>
                
                 <div className="drop-shadow-lg">
                  <img className="mx-auto mb-2 " src={Info1}/>
                </div>
              
              <p className="text-gray-600 mb-2">From this screen, you can export all records to a .csv file by selecting the Export CSV button. The file will be automatically downloaded and includes the following columns: context number, description, interpretation, annotated description, and annotated interpretation. Alternatively, you can select specific record(s) and export them in the same way.</p>
              <p className="text-gray-600 mb-2">From the table view, you can either navigate to a specific form by selecting the corresponding record or create a new context sheet.</p>
              <p className="text-gray-600 mb-2">To create a new context sheet, select the "New Sheet" button. After that, select the microphone icon. Ensure that microphone permissions are granted to the application when prompted by your browser. The microphone will turn green when it’s ready to record. </p>
               <div className="drop-shadow-lg">
                <img className="mx-auto mb-2 " src={Info2}/>
              </div>
              <p className="text-gray-600 mb-2">Please speak clearly and steadily into your device’s microphone. When finished, select <b>microphone icon</b> again. When a specific input field is focused and you begin speaking, its transcription will appear - subject to a slight delay due to the real-time transcription process.</p>
              <p className="text-gray-600 mb-2">You can also type in the input field at any time to make corrections, either during the process or after the transcription.</p>
              <p className="text-gray-600 mb-2">If you wish to fill in the form without using the keyboard (hands-free), you can use the following voice commands:</p>
              <ul className="list-disc text-gray-600" style={{marginLeft:"40px"}}>
                <li><b>"next input"</b> - Move to the next input field</li>
                <li><b>"previous input"</b> - Move to the previous input field</li>
                <li><b>"clear input"</b> - Clear the current input field</li>
                <li><b>"submit form"</b> - Submit the form</li>
              </ul>
            <p className="text-gray-600 mb-2">Please note that while these voice commands can be helpful, they may not always be 100% reliable.</p>
            <p className="text-gray-600 mb-2">Once the form is submitted, both the form and the audio file will be saved automatically. NER annotations will also be extracted automatically from the description and interpretation fields. You will then be redirected to the Results screen, and a confirmation message will appear, indicating the successful submission.</p>
            <p className="text-gray-800 mb-2 font-bold">Reviewing and editing a context sheet</p>
            <p className="text-gray-600 mb-2">Select any record from the Results screen to open it in the Edit view. Here you can review and update the context number, description, and interpretation. You will also find an Annotations section showing the NER entities identified in the description and interpretation text, highlighted by category (e.g. context, artefact, period). Annotations are read-only and are re-extracted automatically whenever the description or interpretation is updated. </p>
             <p className="text-gray-600 mb-2">Each context sheet also includes an audio player to replay the original recording and a download button to save it. You can update, delete, or export the sheet individually as a .csv file compatible with ADS. </p>
             <div className="drop-shadow-lg">
                <img className="mx-auto mb-2 " src={Info3}/>
              </div>

            <p className="text-gray-600 mb-2">To return to the Results screen at any time, select the app logo in the top-left corner.</p>
              <div className="flex justify-end">
                <button className="close-btn " onClick={() => setIsOpen(false)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

import FundImg from '../assets/normal-reproduction-low-resolution.jpg';
import {Link} from  'react-router-dom';

const Footer = () => {
  return (
  
      <footer className="bg-gray-800 text-white p-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-1 lg:grid-cols-3 gap-2 text-center md:text-left">        
            <div className="flex items-start text-left space-x-2">
            <img src={FundImg} 
            className="w-[80px] h-auto flex-shrink-0"
            title="Funded by the European Union under Grant Agreement n. 101132163"
            alt="Funded by the European Union under Grant Agreement n. 101132163"/>
            <span className="md:text-sm sm:text-xs  sm:text-base">Funded by the European Union under Grant Agreement n. 101132163</span>
          </div>                   
          <div>             
          </div>
          <div><p className="font-semibold text-sm mb-2 ">© 2025 Athena Research Center. All rights reserved.</p>
            <p className="font-semibold text-sm mb-2"><Link to="/terms">Terms of Use</Link></p>  
          </div>
        </div>
        <div>For any issues contact atrium@athenarc.gr</div>
      </footer>
  );
};

export default Footer;

import FundImg from '../assets/normal-reproduction-low-resolution.jpg';
import {Link} from  'react-router-dom';

const Footer = () => {
  return (
          <footer className="z-50 bg-gray-50 border-t border-gray-300 shadow-[0_-4px_6px_rgba(0,0,0,0.1)] py-4 px-2">
            {/* <div className="max-w-auto mx-auto grid grid-cols-1 lg:grid-cols-3 gap-4 items-center sm:items-center md:items-center">              
             
              <div className="flex text-start items-center space-x-2 md:items-center sm:items-center justify-center lg:justify-start">
                <img
                  src={FundImg}
                  className="w-20 h-auto flex-shrink-0"
                  title="Funded by the European Union under Grant Agreement n. 101132163"
                  alt="Funded by the European Union under Grant Agreement n. 101132163"
                />
                <span className="text-xs sm:text-base md:text-sm text-gray-700">Funded by the European Union under Grant Agreement n. 101132163</span>
              </div>
              
             
              <div className="text-center lg:col-span-1 lg:w-1/4 sm:w-auto"></div>
              
             
              <div className="flex flex-col items-end md:items-center sm:items-center space-y-1 px-2 text-gray-700 text-xs sm:text-base md:text-sm">
                <p>© 2025-2026 Athena Research Center. All rights reserved.</p>
                <p>
                  <Link to="/terms" className="hover:text-blue-600">
                    Terms of Use
                  </Link>
                </p>
              </div>
            </div> */}

            <div className="max-w-auto mx-auto grid grid-cols-1 lg:grid-cols-3 gap-4 items-center sm:items-center md:items-center">              

                {/* Left: Funded by */}
                <div className="flex text-start items-center space-x-2 md:items-center sm:items-center justify-center lg:justify-start">
                  <img
                    src={FundImg}
                    className="w-20 h-auto flex-shrink-0"
                    title="Funded by the European Union under Grant Agreement n. 101132163"
                    alt="Funded by the European Union under Grant Agreement n. 101132163"
                  />
                  <span className="text-xs sm:text-base md:text-sm text-gray-700 ">
                    Funded by the European Union under Grant Agreement n. 101132163
                  </span>
                </div>
                
                {/* Center: Optional (Smaller for large screens) */}
                <div className="text-center lg:col-span-1 lg:w-1/6 sm:w-auto hidden  lg:block">
                  {/* You can place additional content here, if needed */}
                </div>
                
                {/* Right: Copyright & Terms */}
                <div className="text-center lg:text-end text-gray-700 text-xs sm:text-base md:text-sm ">
                 <p>© 2025-2026 Athena Research Center. All rights reserved.</p>  
                  <p>
                    <Link to="/terms" className="hover:text-blue-600">
                      Terms of Use
                    </Link>
                  </p> 
                </div>
              </div>

            {/* Bottom separator with contact info */}
            <div className="mt-4 md:mt-1 sm:mt-1 border-t border-gray-300 pt-2 text-center text-xs sm:text-base md:text-sm text-gray-500">
                <span>For any issues contact atrium@athenarc.gr</span>
            </div>
        </footer>

  );
};

export default Footer;

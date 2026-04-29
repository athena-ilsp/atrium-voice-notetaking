import {React} from 'react';


export default function NEResponse({text,entities,palette}){

    // Sort entities by start index
  const sorted = [...entities].sort((a, b) => a.start - b.start);
  const elements = [];
  let lastIndex = 0;

   sorted.forEach((entity, i) => {
    // Add normal text before entity
    if (entity.start > lastIndex) {
      elements.push(
        <span key={`text-${i}`} className='my-1'>
          {text.slice(lastIndex, entity.start)}
        </span>
      );
    }

    // Add highlighted entity
    elements.push(
      <span
        key={`entity-${i}`}
        className="inline-block px-2 py-0 rounded"
        style={{
          backgroundColor: palette[entity.label] || "#ddd",
        }}
      >
        {text.slice(entity.start, entity.end)} <span className='text-[0.8rem] leading-none' style={{fontWeight:"800"}}>{entity.label}</span>
      </span>
    );

    lastIndex = entity.end;
  });

  // Add remaining text
  if (lastIndex < text.length) {
    elements.push(
      <span key="text-last">
        {text.slice(lastIndex)}
      </span>
    );
  }

  return <div className='text-start'>{elements}</div>;

}


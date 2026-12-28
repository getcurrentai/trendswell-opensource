import { CheckCircleFilled, CloseCircleFilled } from '@ant-design/icons';

function BestPractices() {
  return (
    <div className="bg-[#EBEFF8] flex justify-between items-center w-full px-[60px] py-[30px] gap-x-7">
      <div className="bg-[#ffffff] rounded-[16px] w-full px-[60px] py-[20px]  min-h-[280px]">
        <div className="font-semibold text-[18px] mb-2">
          Best practices for prompting
        </div>
        <div className="mt-1">
          <CheckCircleFilled />
          {' '}
          Mention what you do and what your goal is.
          <br />
          <br />
          <CheckCircleFilled />
          {' '}
          Keep your prompts 1-2 sentences.
          <br />
          <br />
          <CheckCircleFilled />
          {' '}
          Always use the example fields to give the AI
          context.
          <br />
          <br />
          <div className="flex justify-start items-start">
            <CheckCircleFilled className="mt-1 mr-1" />
            Use negative prompting when needed. For example, you can say, “I
            need to know what products are popular with pet owners. Please
            exclude hamster products”.
          </div>
        </div>
      </div>
      <div className="bg-[#ffffff] rounded-[16px] w-full px-[60px] py-[20px] min-h-[280px]">
        <div className="font-semibold text-[18px] mb-2">
          Things to avoid when prompting
        </div>
        <div className="mt-1">
          <CloseCircleFilled />
          {' '}
          Putting language/country in prompts (use
          dropdowns).
          <br />
          <br />
          <CloseCircleFilled />
          {' '}
          Using open-ended language or asking for
          advice.
          <br />
          <br />
          <div className="flex justify-start items-start">
            <CloseCircleFilled className="mt-1 mr-1" />
            Making requests that are too broad. For example, “I need to know
            technology trends”. Technology can cover many different topics.
            Instead, try and be specific with requests like, “I need to know
            mobile technology trends for my blog”.
          </div>
        </div>
      </div>
    </div>
  );
}

export default BestPractices;

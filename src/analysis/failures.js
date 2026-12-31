// Only known categories, counts and completion metadata reach the UI.
// Provider errors may contain the prompt, connection information or credentials.
const reasons={
    network:['서버에 연결하지 못했어요.','네트워크와 실리태번 서버 연결을 확인해 주세요.',true],
    timeout:['응답 시간이 초과됐어요.','잠시 후 다시 시도하거나 분석 범위를 줄여 보세요.',true],
    busy:['서버가 요청을 처리하지 못했어요.','잠시 후 다시 시도하거나 다른 연결 프로필을 선택해 보세요.',true],
    rate:['요청 횟수 제한에 도달했어요.','제공자의 요청 한도를 확인하고 잠시 후 다시 시도해 주세요.'],
    credit:['잔액이나 사용 한도가 부족해요.','선택한 프로필의 API 제공자에서 잔액과 사용 한도를 확인해 주세요.'],
    auth:['인증 또는 접근 권한을 확인해 주세요.','연결 프로필의 API 키와 모델 사용 권한을 확인해 주세요.'],
    model:['요청한 모델이나 주소를 찾지 못했어요.','연결 프로필의 모델 이름과 API 주소를 확인해 주세요.'],
    context:['모델의 문맥 한도를 넘었어요.','참고 문맥을 줄이거나 최대 출력 토큰을 낮춰 보세요.'],
    blocked:['모델이 답변을 제한했어요.','분석할 표현과 원문 범위를 확인해 주세요.'],
    length:['출력 토큰 한도에 도달했어요.','최대 출력 토큰을 늘리거나 추천 개수와 분석 항목을 줄여 보세요.'],
    thinking:['추론으로 출력 토큰을 모두 사용했어요.','추론 사용을 끄거나 최대 출력 토큰을 늘려 보세요.'],
    empty:['모델이 빈 응답을 보냈어요.','연결 프로필과 모델 설정을 확인해 주세요.',true],
    noAnswer:['추론 뒤에 분석 답변이 없어요.','추론 사용을 끄거나 최대 출력 토큰을 늘려 보세요.'],
    format:['분석 결과의 형식을 읽지 못했어요.','답변이 잘렸거나 형식이 다를 수 있어요. 분석 항목을 줄이거나 프롬프트를 확인해 주세요.'],
    match:['선택한 부분과 겹치는 원문 표현을 찾지 못했어요.','선택한 표현과 참고 문맥을 확인해 주세요.'],
    translated:['번역문에 대응하는 원문 표현을 찾지 못했어요.','선택한 부분과 대응 원문을 확인해 주세요.'],
    unknown:['분석 요청에 실패했어요.','실리태번에서 정확한 원인을 확인할 수 없어요. 연결 프로필과 서버 상태를 확인해 주세요.']
};

export function failure(code,details={}){
    const [message,help,retryable=false]=reasons[code];
    return Object.assign(new Error(message),{code,help,retryable,details});
}

export function requestFailure(error){
    const messages=[];
    let status;
    for(let e=error;e&&messages.length<4;e=e.cause){
        const message=String(e.message??e).slice(0,2000);
        messages.push(message+' '+(e.code??'')+' '+(e.name??''));
        const n=Number(e.status??e.statusCode??e.response?.status??message.match(/(?:^|HTTP\S*\s+|status[: ]+|\bcode[: ]+)([45]\d\d)\b/i)?.[1]);
        if(Number.isInteger(n)&&n>=400&&n<=599)status=n;
    }
    const text=messages.join(' ');
    const fail=code=>failure(code,status?{status}:{});
    if(status===402||/insufficient[_ ](?:quota|balance|credits)|billing hard limit|credit balance|quota exceeded/i.test(text))return fail('credit');
    if([401,403].includes(status)||/invalid[_ ]api[_ ]key|unauthori[sz]ed|forbidden|authentication failed/i.test(text))return fail('auth');
    if(status===429||/rate[_ ]limit|too many requests/i.test(text))return fail('rate');
    if(status===404||/model_not_found|model .*not found/i.test(text))return fail('model');
    if(status===413||/context_length_exceeded|maximum context length|context window exceeded/i.test(text))return fail('context');
    if(status>=400&&status<500&&status!==408)return fail('unknown');
    if(status===408||status===504||/timed? ?out|timeout/i.test(text))return fail('timeout');
    if([500,502,503,529].includes(status)||/overloaded|service unavailable|bad gateway/i.test(text))return fail('busy');
    if(!status&&/failed to fetch|fetch failed|networkerror|network error|load failed|ECONNRESET|ECONNREFUSED/i.test(text))return fail('network');
    return fail('unknown');
}

const count=n=>Number.isSafeInteger(n)&&n>=0?n:undefined;

export function readAnswer(ctx,profile,response){
    if(response?.error)throw requestFailure(response.error);
    const first=response?.choices?.[0];
    const usage=response?.usage??{};
    const output=count(usage.completion_tokens??usage.output_tokens);
    const reasoning=count(usage.completion_tokens_details?.reasoning_tokens??usage.output_tokens_details?.reasoning_tokens);
    const finish=first?.finish_reason??response?.stop_reason??response?.finish_reason??response?.candidates?.[0]?.finishReason?.toLowerCase();
    const details={output,reasoning};
    if(['length','max_tokens','max_output_tokens','stop','end_turn','content_filter','refusal'].includes(finish))details.finish=finish;
    if(['content_filter','refusal','safety','blocked'].includes(finish)||first?.message?.refusal||response?.promptFeedback?.blockReason)throw failure('blocked',details);
    const api=ctx.CONNECT_API_MAP?.[profile.api]?.selected??'openai';
    const raw=typeof response==='string'?response:typeof response?.content==='string'?response.content
        :response&&(ctx.extractMessageFromData?.(response,api)??first?.message?.content??first?.text??response.text);
    const body=String(raw??'').replace(/<think>[\s\S]*?(?:<\/think>|$)/gi,'').trim();
    if(['length','max_tokens','max_output_tokens'].includes(finish)){
        throw failure(!body&&output>0&&reasoning===output?'thinking':'length',details);
    }
    if(!body&&finish&&!['stop','end_turn'].includes(finish))throw failure('unknown',details);
    if(!body){
        const thought=reasoning||first?.message?.reasoning_content||first?.message?.reasoning||response?.reasoning||String(raw??'').trim();
        throw failure(thought?'noAnswer':'empty',details);
    }
    return {body,details};
}

function pause(ms,signal){
    return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{
            signal.removeEventListener('abort',abort);
            resolve();
        },ms);
        function abort(){
            clearTimeout(timer);
            reject(signal.reason);
        }
        signal.addEventListener('abort',abort,{once:true});
        if(signal.aborted)abort();
    });
}

// The number of retries excludes the initial user-initiated request.
export async function withRetries(run,limit,signal,progress,wait=pause){
    for(let attempt=0;;attempt++){
        signal.throwIfAborted();
        if(attempt)progress?.(attempt,0);
        try{
            const result=await run();
            signal.throwIfAborted();
            return result;
        }catch(error){
            signal.throwIfAborted();
            if(!error.retryable||attempt>=limit){
                error.attempts=attempt+1;
                throw error;
            }
            const seconds=2**(attempt+1);
            progress?.(attempt+1,seconds,error.message);
            await wait(seconds*1000,signal);
        }
    }
}

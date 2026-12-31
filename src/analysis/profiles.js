export function profiles(ctx) {
    try{
        const service=ctx.ConnectionManagerRequestService;
        if(!service?.sendRequest)return [];
        return service.getSupportedProfiles?.()??ctx.extensionSettings.connectionManager?.profiles??[];
    }catch{return [];}
}

export function defaultMaxTokens(mode,limit){
    if(!mode)return 3200;
    return Math.max(3200,Math.min(12000,((limit||20)+3)*500));
}

// ST merges the fifth argument over the profile's generation preset for this request.
// An undefined effort is stripped before that merge, so use null to clear a preset value.
export function reasoningOverrides(ctx,profile,enabled=true){
    const api=ctx.CONNECT_API_MAP?.[profile.api];
    if(api?.selected==='textgenerationwebui')return {};
    const source=api?.source??profile.api;
    let effort=null;
    if(['makersuite','google','vertexai'].includes(source))effort=enabled?'auto':'min';
    else if(source==='claude'&&enabled)effort='low';
    else if(!enabled&&['openrouter','fireworks'].includes(source))effort='none';
    else if(source==='nanogpt'&&!enabled)effort='min';
    else if(['openai','oai','azure_openai'].includes(source)){
        const model=profile.model||'';
        if(enabled&&/^gpt-[56]/.test(model))effort='low';
        if(!enabled&&/^gpt-(?:5\.[456]|6-(?:sol|luna)|6\.1-terra)/.test(model))effort='none';
    }
    return {include_reasoning:enabled,reasoning_effort:effort};
}

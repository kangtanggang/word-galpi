export function profiles(ctx) {
    try{
        const service=ctx.ConnectionManagerRequestService;
        if(!service?.sendRequest)return [];
        return service.getSupportedProfiles?.()??ctx.extensionSettings.connectionManager?.profiles??[];
    }catch{return [];}
}

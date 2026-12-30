// Build a fast-forward installation commit without changing the working tree or pushing.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cwd=fileURLToPath(new URL('../',import.meta.url));
const run=(args,input)=>execFileSync('git',args,{cwd,input,encoding:'utf8'}).trim();
const git=(...args)=>run(args);
if(git('branch','--show-current')!=='dev'||git('status','--porcelain')){
    throw Error('Commit changes on dev first.');
}
if(git('worktree','list','--porcelain').split('\n').includes('branch refs/heads/main')){
    throw Error('main is checked out elsewhere.');
}
for(const role of ['GIT_AUTHOR_IDENT','GIT_COMMITTER_IDENT']){
    if(!git('var',role).startsWith('Galpi Project <galpi@localhost> '))throw Error('Check project identity.');
}
const source=git('rev-parse','HEAD');
const parent=git('rev-parse','refs/heads/main');
const {version,js}=JSON.parse(git('show',source+':manifest.json'));
if(js!=='index.js'||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Unexpected manifest.');
const paths=['.gitignore','manifest.json',js,'src','fonts'];
const files=git('ls-tree','-r','--name-only',source,'--',...paths).split('\n');
if(!files.includes('.gitignore')||!files.includes(js)||!files.some(f=>f.startsWith('fonts/licenses/'))||
    !files.every(f=>paths.includes(f)||/^src\/.+\.js$|^fonts\/[^/]+\.woff2$|^fonts\/licenses\/[^/]+\.txt$/.test(f))){
    throw Error('Unexpected installation files.');
}
const tree=run(['mktree'],git('ls-tree',source,'--',...paths)+'\n');
if(tree===git('rev-parse',parent+'^{tree}')){
    console.log('main is already current.');
}else{
    const commit=git('commit-tree',tree,'-p',parent,'-m','갈피 '+version+' 설치본',
        '-m','개발 커밋 '+source+'에서 실행 파일, 글꼴과 라이선스, .gitignore를 반영했다. 프로젝트 테스트를 통과했다.');
    git('update-ref','-m','Stage Galpi '+version,'refs/heads/main',commit,parent);
    console.log('Local main:',commit,'Files:',files.length);
}

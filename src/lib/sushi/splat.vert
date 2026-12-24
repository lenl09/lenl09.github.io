#version 300 es
precision highp float;
precision highp int;
uniform highp usampler2D model;
uniform vec3 eye,ex,ey,ez;
uniform vec2 size,offset;
uniform float f;
layout(location=0) in uint idx;
out vec2 rel;
flat out vec4 color;
uvec4 load(uint i){return texelFetch(model,ivec2(int(i&4095u),int(i>>12u)),0);}
void main(){
 gl_Position=vec4(2,2,2,1);
 uint base=idx*2u;
 uvec4 a=load(base),b=load(base+1u);
 vec3 v=uintBitsToFloat(a.xyz)-eye;
 vec3 q=vec3(dot(ex,v),dot(ey,v),dot(ez,v));
 if(q.z<.025)return;
 color=vec4(uvec4(a.w,a.w>>8u,a.w>>16u,a.w>>24u)&uvec4(255u))/255.;
 if(color.a<.0039)return;
 vec2 center=f*q.xy/q.z+offset;
 if(any(greaterThan(abs(center),size*.85)))return;
 vec2 ab=unpackHalf2x16(b.x),cd=unpackHalf2x16(b.y),ef=unpackHalf2x16(b.z);
 mat3 cov=mat3(ab,cd.x,ab.y,cd.y,ef.x,cd.x,ef);
 vec3 jx=(ex-ez*(q.x/q.z))*(.001*f/q.z);
 vec3 jy=(ey-ez*(q.y/q.z))*(.001*f/q.z);
 float xx=dot(jx,cov*jx)+.3;
 float yx=dot(jy,cov*jx);
 float yy=dot(jy,cov*jy)+.3;
 // Dampen the pixel filter's excess opacity on subpixel texture when zoomed out.
 if(idx>=341896u){
    float k=clamp(f/(q.z*3350.),0.,1.);
    float d=.30*(1.-k*k);
    float det=max(xx*yy-yx*yx,.09);
    float ratio=sqrt(clamp(((xx-d)*(yy-d)-yx*yx)/det,0.,1.));
    color.a*=mix(.17,1.,ratio);
 }
 float L=sqrt(max(.3,xx));
 float M=yx/L;
 float N=sqrt(max(.3,yy-M*M));
 rel=vec2((gl_VertexID&1)==0?-3.2:3.2,gl_VertexID<2?-3.2:3.2);
 vec2 pixel=center+vec2(L*rel.x,M*rel.x+N*rel.y);
 gl_Position=vec4(pixel*vec2(2.,-2.)/size,0.,1.);
}

#version 300 es
precision highp float;
in vec2 rel;
flat in vec4 color;
out vec4 pixel;
void main(){
 float alpha=min(.999,color.a*exp(-.5*dot(rel,rel)));
 if(alpha<.00392156) discard;
 pixel=vec4(color.rgb,alpha);
}

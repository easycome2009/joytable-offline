#include <jni.h>
#include <android/log.h>
#include <algorithm>
#include <array>
#include <cmath>
#include <sstream>
#include <stdexcept>
#include "doudizhu/policy.h"

namespace {
using namespace doudizhu;
Policy policy;
void check(bool ok) {
    if (!ok) throw std::invalid_argument("Invalid game observation");
}
std::string read(JNIEnv *env, jstring value) {
    check(value && env->GetStringUTFLength(value)<=65536);
    const char *bytes=env->GetStringUTFChars(value,nullptr);
    check(bytes!=nullptr);
    std::string result(bytes);
    env->ReleaseStringUTFChars(value,bytes);
    return result;
}
CardSet cards(const std::string &text) {
    check(text.size()<=20);
    auto c=ParseCards(text);
    for(int r=0;r<15;r++)check(c[r]<=(r<13?4:1));
    return c;
}
// Token format is "-" or type (B..O), main rank (A..O) and card symbols.
Move moveOf(const std::string &token,int player) {
    if(token=="-")return MakePass(player);
    check(token.size()>=3 && token[0]>='B' && token[0]<='O' && token[1]>='A' && token[1]<='O');
    auto c=cards(token.substr(2));
    check(c[token[1]-'A']>0);
    return MakeMove(static_cast<CardType>(token[0]-'A'),token[1]-'A'+3,c,player);
}
int evaluate(const std::string &packet) {
    std::istringstream input(packet);
    int player,landlord,count;
    std::string hand,bottom,token;
    check(bool(input>>player>>landlord>>hand>>bottom>>count));
    check(player>=0 && player<3 && landlord>=0 && landlord<3 && count>=0 && count<=162);
    check((landlord+count)%3==player);
    PublicView view;
    view.activePlayerId=view.viewingPlayerId=player;
    view.landlordId=landlord;
    view.bottom=cards(bottom);
    view.myHand=cards(hand);
    check(view.bottom.Total()==3);
    view.cardCounts={17,17,17};
    view.cardCounts[landlord]=20;
    for(int i=0;i<count;i++){
        const int seat=(landlord+i)%3;
        check(bool(input>>token));
        auto move=moveOf(token,seat);
        view.cardCounts[seat]-=move.CardCount();
        check(view.cardCounts[seat]>0);
        view.moveHistory.push_back(move);
    }
    check(view.cardCounts[player]==view.myHand.Total());
    const auto unseen=view.ComputeUnseenCards();
    for(int r=0;r<15;r++)check(unseen[r]>=0);
    const View state=Observe(view);
    std::array<float,kNodeSize> node;
    std::array<float,kSeqSize> seq;
    Encode(state,node.data(),seq.data());
    std::vector<float> features;
    int options=0;
    while(input>>token){
        check(options<2048);
        auto move=moveOf(token,player);
        for(int r=0;r<15;r++)check(move.cards[r]<=view.myHand[r]);
        features.resize((options+1)*kActionSize);
        ActionFeature(state,move,features.data(),options*kActionSize);
        ++options;
    }
    check(options>0);
    const auto scores=policy.Score(state.actorIndex,node.data(),seq.data(),features.data(),options);
    for(float v:scores)check(std::isfinite(v));
    return int(std::max_element(scores.begin(),scores.end())-scores.begin());
}
} // namespace

extern "C" JNIEXPORT jboolean JNICALL
Java_com_joytable_offline_OfflinePolicy_loadActors(JNIEnv *env,jclass,jstring dir) {
    try {
        if(policy.Load(read(env,dir)))return JNI_TRUE;
        __android_log_print(ANDROID_LOG_ERROR,"JoyPolicy","%s",policy.Error().c_str());
    } catch(const std::exception &e) {
        __android_log_print(ANDROID_LOG_ERROR,"JoyPolicy","%s",e.what());
    }
    return JNI_FALSE;
}
extern "C" JNIEXPORT jint JNICALL
Java_com_joytable_offline_OfflinePolicy_selectMove(JNIEnv *env,jclass,jstring packet) {
    try {return evaluate(read(env,packet));}
    catch(const std::exception &e) {
        __android_log_print(ANDROID_LOG_WARN,"JoyPolicy","%s",e.what());
        return -1;
    }
}

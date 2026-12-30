// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'sign_consent_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SignConsentRequest _$SignConsentRequestFromJson(Map<String, dynamic> json) =>
    SignConsentRequest(
      commandId: json['commandId'] as String,
      name: json['name'] as String,
      relation: $enumDecodeNullable(_$SignerRelationEnumMap, json['relation']),
      signature: PlanSignature.fromJson(
        json['signature'] as Map<String, dynamic>,
      ),
      whyNotPatient: $enumDecodeNullable(
        _$WhyNotPatientEnumMap,
        json['whyNotPatient'],
      ),
    );

Map<String, dynamic> _$SignConsentRequestToJson(SignConsentRequest instance) =>
    <String, dynamic>{
      'commandId': instance.commandId,
      'name': instance.name,
      'relation': instance.relation,
      'signature': instance.signature,
      'whyNotPatient': instance.whyNotPatient,
    };

const _$SignerRelationEnumMap = {
  SignerRelation.father: 'father',
  SignerRelation.mother: 'mother',
  SignerRelation.guardian: 'guardian',
  SignerRelation.spouse: 'spouse',
  SignerRelation.child: 'child',
  SignerRelation.sibling: 'sibling',
  SignerRelation.relative: 'relative',
};

const _$WhyNotPatientEnumMap = {
  WhyNotPatient.cannotWrite: 'cannot_write',
  WhyNotPatient.cannotSee: 'cannot_see',
  WhyNotPatient.tooIll: 'too_ill',
  WhyNotPatient.cannotDecide: 'cannot_decide',
};

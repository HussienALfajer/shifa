// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'consent_signer_input.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ConsentSignerInput _$ConsentSignerInputFromJson(Map<String, dynamic> json) =>
    ConsentSignerInput(
      name: json['name'] as String,
      relation: $enumDecodeNullable(_$SignerRelationEnumMap, json['relation']),
      whyNotPatient: $enumDecodeNullable(
        _$WhyNotPatientEnumMap,
        json['whyNotPatient'],
      ),
    );

Map<String, dynamic> _$ConsentSignerInputToJson(ConsentSignerInput instance) =>
    <String, dynamic>{
      'name': instance.name,
      'relation': instance.relation,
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

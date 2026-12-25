// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'deletion_proof_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DeletionProofRequest _$DeletionProofRequestFromJson(
  Map<String, dynamic> json,
) => DeletionProofRequest(
  way: $enumDecodeNullable(_$ProofWayEnumMap, json['way']),
);

Map<String, dynamic> _$DeletionProofRequestToJson(
  DeletionProofRequest instance,
) => <String, dynamic>{'way': ?instance.way};

const _$ProofWayEnumMap = {ProofWay.reception: 'reception'};

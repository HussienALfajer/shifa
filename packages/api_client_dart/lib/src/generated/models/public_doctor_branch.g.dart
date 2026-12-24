// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'public_doctor_branch.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicDoctorBranch _$PublicDoctorBranchFromJson(Map<String, dynamic> json) =>
    PublicDoctorBranch(
      next: json['next'] == null
          ? null
          : NextFree.fromJson(json['next'] as Map<String, dynamic>),
      slug: json['slug'] as String,
    );

Map<String, dynamic> _$PublicDoctorBranchToJson(PublicDoctorBranch instance) =>
    <String, dynamic>{'next': instance.next, 'slug': instance.slug};
